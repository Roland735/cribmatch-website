import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Paynow } from "paynow";
import { applyCvPaymentUpdate, cvBaseUrl, cvPaymentIsPaid, cvPaymentSetup, refreshCvPayment, startCvPayment } from "./cvPayments";

const key = "fictional-test-key";
const signer = new Paynow("123", key);
function signed(values) {
  return new URLSearchParams({ ...values, hash: signer.generateHash(values, key) }).toString();
}

function repository() {
  let saved;
  const orders = {
    insertOne: vi.fn(async (order) => {
      if (saved) throw Object.assign(new Error("Duplicate"), { code: 11000 });
      saved = structuredClone(order);
    }),
    findOne: async (query) => saved && (!query.reference || query.reference === saved.reference) ? structuredClone(saved) : null,
    updateOne: async (filter, { $set }) => {
      if (typeof filter.status === "string" && filter.status !== saved.status) return { modifiedCount: 0 };
      if (filter.status?.$nin?.includes(saved.status) || (filter.paidAt && saved.paidAt)) return { modifiedCount: 0 };
      Object.assign(saved, $set);
      return { modifiedCount: 1 };
    },
  };
  return { collection: () => orders, saved: () => structuredClone(saved) };
}

beforeEach(() => {
  vi.stubEnv("CV_PAYNOW_INTEGRATION_ID", "123");
  vi.stubEnv("CV_PAYNOW_INTEGRATION_KEY", key);
  vi.stubEnv("APP_BASE_URL", "https://example.invalid");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("CV Paynow checkout", () => {
  it("uses regular Paynow credentials and the Vercel production domain when local URLs cannot receive callbacks", async () => {
    vi.stubEnv("CV_PAYNOW_INTEGRATION_ID", "");
    vi.stubEnv("CV_PAYNOW_INTEGRATION_KEY", "");
    vi.stubEnv("PAYNOW_INTEGRATION_ID", " 123 ");
    vi.stubEnv("PAYNOW_INTEGRATION_KEY", " " + key + " ");
    vi.stubEnv("APP_BASE_URL", "http://localhost:3000");
    vi.stubEnv("NEXTAUTH_URL", "http://localhost:3000");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "cv.example.invalid");
    expect(cvBaseUrl()).toBe("https://cv.example.invalid");
    expect(cvPaymentSetup()).toEqual({
      credentialsConfigured: true,
      callbackUrl: "https://cv.example.invalid/api/cv/payment/callback",
    });
    vi.stubGlobal("fetch", vi.fn(async (_url, options) => {
      expect(options.body.get("id")).toBe("123");
      expect(options.body.get("resulturl")).toBe("https://cv.example.invalid/api/cv/payment/callback");
      return new Response(signed({
        status: "Ok", browserurl: "https://www.paynow.co.zw/Payment/Confirm/123",
        pollurl: "https://www.paynow.co.zw/interface/checkpayment/?guid=mock",
      }));
    }));
    expect(await startCvPayment(repository(), { _id: "cv-2", accessKey: "secret", priceCents: 250 }))
      .toMatchObject({ status: "pending" });
  });

  it("reuses checkout and only confirms a signed matching payment", async () => {
    const db = repository();
    const version = { _id: "cv-1", accessKey: "cv-key", priceCents: 250, channel: "whatsapp" };
    const poll = "https://www.paynow.co.zw/interface/checkpayment/?guid=mock";
    const hosted = "https://www.paynow.co.zw/Payment/Confirm/123";
    const fetchMock = vi.fn(async (url, options) => {
      if (url === poll) {
        return new Response(signed({ reference: db.saved().reference, paynowreference: "Test001", amount: "2.50", status: "Paid" }));
      }
      expect(url).toBe("https://www.paynow.co.zw/interface/initiatetransaction");
      expect(options.body.get("amount")).toBe("2.5");
      expect(decodeURI(options.body.get("resulturl"))).toBe("https://example.invalid/api/cv/payment/callback");
      return new Response(signed({ status: "Ok", browserurl: hosted, pollurl: poll }));
    });
    vi.stubGlobal("fetch", fetchMock);
    const order = await startCvPayment(db, version);
    expect(order).toMatchObject({ _id: "cv-1", currency: "USD", status: "pending", checkoutUrl: hosted });
    expect(cvPaymentIsPaid(order)).toBe(false);
    expect(await startCvPayment(db, version)).toEqual(order);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const update = { reference: order.reference, paynowreference: "Test001", amount: "2.50", status: "Paid" };
    await expect(applyCvPaymentUpdate(db, new URLSearchParams({ ...update, hash: "invalid" }).toString())).rejects.toThrow();
    await expect(applyCvPaymentUpdate(db, signed({ ...update, amount: "0.01" }))).rejects.toThrow();
    await expect(applyCvPaymentUpdate(db, signed({ ...update, reference: "other-order" }))).rejects.toThrow();
    expect(cvPaymentIsPaid(db.saved())).toBe(false);
    const paid = await refreshCvPayment(db, order);
    expect(cvPaymentIsPaid(paid)).toBe(true);
    expect(paid.paidAt).toBeInstanceOf(Date);
    const duplicate = await applyCvPaymentUpdate(db, signed(update));
    expect(duplicate.paidAt).toEqual(paid.paidAt);
    const refund = await applyCvPaymentUpdate(db, signed({ ...update, status: "Refunded" }));
    expect(cvPaymentIsPaid(refund)).toBe(false);
    expect((await applyCvPaymentUpdate(db, signed(update))).status).toBe("refunded");
  });

  it("rejects checkout or polling URLs outside Paynow", async () => {
    const db = repository();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(signed({
      status: "Ok", browserurl: "https://www.paynow.co.zw/Payment/Confirm/123", pollurl: "https://example.invalid/status",
    }))));
    await expect(startCvPayment(db, { _id: "cv-1", accessKey: "secret", priceCents: 250 })).rejects.toThrow();
    expect(db.saved().status).toBe("checkout failed");
    expect(db.saved().pollUrl).toBeUndefined();
  });
});
