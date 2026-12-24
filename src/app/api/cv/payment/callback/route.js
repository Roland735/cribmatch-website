import clientPromise from "@/lib/mongodb";
import { applyCvPaymentUpdate } from "@/lib/cvPayments";
import { sendUnlockedCvOnWhatsApp } from "@/lib/whatsappResumeBuilder";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request) {
  const raw = await request.text();
  if (!raw || raw.length > 5000) return new Response("Invalid update", { status: 400 });
  const db = (await clientPromise).db();
  let order;
  try { order = await applyCvPaymentUpdate(db, raw); }
  catch { return new Response("Could not verify update", { status: 422 }); }
  try {
    if (await sendUnlockedCvOnWhatsApp(db, order) === "generating") return new Response("CV generation pending", { status: 503 });
  } catch { return new Response("CV generation pending", { status: 503 }); }
  return new Response("OK");
}
