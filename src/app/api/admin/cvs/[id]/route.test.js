import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  session: vi.fn(), findOne: vi.fn(), settingsFind: vi.fn(), settingsSave: vi.fn(),
  insertOrder: vi.fn(), replaceOrder: vi.fn(), findOrder: vi.fn(), send: vi.fn(),
}));
vi.mock("next-auth", () => ({ getServerSession: mocks.session }));
vi.mock("@/lib/auth", async (original) => ({ ...await original(), authOptions: {} }));
vi.mock("@/lib/whatsappResumeBuilder", () => ({ sendUnlockedCvOnWhatsApp: mocks.send }));
vi.mock("@/lib/mongodb", () => ({
  default: Promise.resolve({ db: () => ({ collection: (name) => ({
    cv_settings: { findOne: mocks.settingsFind, updateOne: mocks.settingsSave },
    cv_versions: { findOne: mocks.findOne },
    cv_payment_orders: { insertOne: mocks.insertOrder, findOneAndReplace: mocks.replaceOrder, findOne: mocks.findOrder },
  })[name] }) }),
}));
import { GET, POST } from "./route";
import { PATCH as setCode } from "../release-code/route";
import { cvPaymentIsPaid, publicCvPayment, startCvPayment } from "@/lib/cvPayments";

beforeEach(() => vi.resetAllMocks());
const params = { id: "test-cv" };
const code = "fictional-internal-code";
const command = (action, value = code) => new Request("https://example.test", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, code: value }),
});

it("does not load a candidate PDF for a non-admin", async () => {
  mocks.session.mockResolvedValue({ user: { role: "user" } });
  expect((await GET(null, { params })).status).toBe(403);
  expect(mocks.findOne).not.toHaveBeenCalled();
});

it("requires an admin session before reading or writing release settings", async () => {
  mocks.session.mockResolvedValue({ user: { role: "user" } });
  expect((await setCode(command("set"))).status).toBe(403);
  expect((await POST(command("release"), { params })).status).toBe(403);
  expect(mocks.settingsSave).not.toHaveBeenCalled();
  expect(mocks.settingsFind).not.toHaveBeenCalled();
});

it("stores only a salted code hash, verifies the code and keeps a release out of confirmed payments", async () => {
  mocks.session.mockResolvedValue({ user: { role: "admin", phoneNumber: "+263770000000" } });
  const configured = await setCode(command("set"));
  expect(await configured.json()).toEqual({ configured: true });
  const { $set: settings } = mocks.settingsSave.mock.calls[0][1];
  expect(JSON.stringify(settings)).not.toContain(code);
  expect(settings.password).toMatchObject({ salt: expect.any(String), hash: expect.any(String) });
  mocks.settingsFind.mockResolvedValue(settings);
  expect((await POST(command("release", "incorrect-fictional-code"), { params })).status).toBe(403);
  expect(mocks.findOne).not.toHaveBeenCalled();
  const version = { _id: params.id, priceCents: 250, channel: "whatsapp" };
  mocks.findOne.mockResolvedValue(version);
  mocks.send.mockResolvedValue("sent");
  expect(await (await POST(command("release"), { params })).json()).toEqual({ released: true, delivery: "sent" });
  const order = mocks.insertOrder.mock.calls[0][0];
  expect(order).toMatchObject({ status: "waived", priceCents: 250, waivedBy: "+263770000000" });
  expect(cvPaymentIsPaid(order)).toBe(false);
  expect(publicCvPayment(order, version)).toEqual({ required: false, amount: null, paid: true, status: "ready", checkoutUrl: null });
  mocks.insertOrder.mockRejectedValue(Object.assign(Error("Duplicate order"), { code: 11000 }));
  mocks.findOrder.mockResolvedValue(order);
  expect(await startCvPayment({ collection: () => ({ insertOne: mocks.insertOrder, findOne: mocks.findOrder }) }, version)).toBe(order);
  mocks.findOrder.mockResolvedValue({ status: "pending" });
  expect((await POST(command("release"), { params })).status).toBe(409);
  expect(mocks.send).toHaveBeenCalledTimes(1);
});

it("serves saved PDFs privately to admins, including unpaid drafts", async () => {
  mocks.session.mockResolvedValue({ user: { role: "admin" } });
  mocks.findOne.mockResolvedValue({ priceCents: 250, filename: "sample.pdf", pdf: Buffer.from("%PDF-test") });
  const response = await GET(null, { params });
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await response.text()).toBe("%PDF-test");
});
