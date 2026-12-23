import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { parseCvPriceCents, saveCvPriceCents } from "@/lib/cvPricing";

export const runtime = "nodejs";

export async function PATCH(request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });
  const body = await request.json().catch(() => null);
  const priceCents = parseCvPriceCents(body?.priceUsd);
  if (priceCents === null) {
    return Response.json({ error: "Enter a valid USD amount with up to two decimal places." }, { status: 400 });
  }
  const db = (await clientPromise).db();
  await saveCvPriceCents(db, priceCents, session.user.phoneNumber || null);
  return Response.json({ priceCents }, { headers: { "Cache-Control": "private, no-store" } });
}
