import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), findOne: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession: mocks.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/mongodb", () => ({
  default: Promise.resolve({ db: () => ({ collection: () => ({ findOne: mocks.findOne }) }) }),
}));
import { GET } from "./route";

beforeEach(() => vi.clearAllMocks());
const params = { id: "test-cv" };

it("does not load a candidate PDF for a non-admin", async () => {
  mocks.session.mockResolvedValue({ user: { role: "user" } });
  expect((await GET(null, { params })).status).toBe(403);
  expect(mocks.findOne).not.toHaveBeenCalled();
});

it("serves saved PDFs privately to admins, including unpaid drafts", async () => {
  mocks.session.mockResolvedValue({ user: { role: "admin" } });
  mocks.findOne.mockResolvedValue({ priceCents: 250, filename: "sample.pdf", pdf: Buffer.from("%PDF-test") });
  const response = await GET(null, { params });
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await response.text()).toBe("%PDF-test");
});
