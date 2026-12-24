import clientPromise from "@/lib/mongodb";
import { cvKeyMatches } from "@/lib/cvVersionAccess";
import { cvPaymentUnlocks, publicCvPayment, refreshCvPayment, startCvPayment } from "@/lib/cvPayments";
import { sendUnlockedCvOnWhatsApp } from "@/lib/whatsappResumeBuilder";

export const runtime = "nodejs";
export const maxDuration = 60;
const privateHeaders = { "Cache-Control": "private, no-store" };

export async function POST(request, { params }) {
  const { id } = await params;
  const { key, action } = await request.json().catch(() => ({}));
  if (!["start", "check"].includes(action)) return Response.json({ error: "Unsupported action" }, { status: 400 });
  const db = (await clientPromise).db();
  const version = await db.collection("cv_versions").findOne({ _id: id, expiresAt: { $gt: new Date() } }, { projection: { pdf: 0 } });
  if (!version || !cvKeyMatches(version.accessKey, key)) {
    return Response.json({ error: "This CV link is invalid or expired." }, { status: 404, headers: privateHeaders });
  }
  try {
    let order = version.priceCents ? await db.collection("cv_payment_orders").findOne({ _id: id }) : null;
    let generation = null;
    if (version.priceCents) {
      if (action === "start" && !cvPaymentUnlocks(order)) order = await startCvPayment(db, version);
      else if (order?.status === "pending") order = await refreshCvPayment(db, order);
      generation = await sendUnlockedCvOnWhatsApp(db, order);
    }
    return Response.json({ ...publicCvPayment(order, version), generating: generation === "generating" }, { headers: privateHeaders });
  } catch {
    return Response.json({ error: "Paynow is temporarily unavailable. Please try again shortly." }, { status: 502, headers: privateHeaders });
  }
}
