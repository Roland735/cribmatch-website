import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), updateOne: vi.fn(), findOne: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession: mocks.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
const db = { collection: () => ({ updateOne: mocks.updateOne, findOne: mocks.findOne }) };
vi.mock("@/lib/mongodb", () => ({ default: Promise.resolve({ db: () => db }) }));

import { PATCH } from "./route";
import { getCvPriceCents } from "@/lib/cvPricing";

const request = (priceUsd) => new Request("https://example.invalid/api/admin/cvs/pricing", {
  method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ priceUsd }),
});

beforeEach(() => vi.resetAllMocks());

describe("admin CV price", () => {
  it("rejects a price change by a non-admin", async () => {
    mocks.session.mockResolvedValue({ user: { role: "user" } });
    expect((await PATCH(request("2.50"))).status).toBe(403);
    expect(mocks.updateOne).not.toHaveBeenCalled();
  });

  it.each(["", "-10", "2.501", "1e3", null])("rejects invalid price %j", async (value) => {
    mocks.session.mockResolvedValue({ user: { role: "admin" } });
    expect((await PATCH(request(value))).status).toBe(400);
    expect(mocks.updateOne).not.toHaveBeenCalled();
  });

  it("stores the exact cents set by an admin and supports a deliberate free price", async () => {
    let stored;
    mocks.session.mockResolvedValue({ user: { role: "admin", phoneNumber: "+263770000001" } });
    mocks.updateOne.mockImplementation(async (query, update, options) => {
      expect(query).toEqual({ _id: "cv-pricing" });
      expect(options).toEqual({ upsert: true });
      stored = update.$set;
    });
    mocks.findOne.mockImplementation(async () => stored);
    expect(await getCvPriceCents(db)).toBeNull();

    const paid = await PATCH(request("2.51"));
    expect(await paid.json()).toEqual({ priceCents: 251 });
    expect(await getCvPriceCents(db)).toBe(251);
    expect(stored.updatedBy).toBe("+263770000001");

    const free = await PATCH(request("0"));
    expect(await free.json()).toEqual({ priceCents: 0 });
    expect(await getCvPriceCents(db)).toBe(0);
  });
});
