import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { cvPdfResponse } from "@/lib/cvVersionAccess";
import { releaseCvWithoutPayment, verifyCvReleaseCode } from "@/lib/cvAdminRelease";
import { sendUnlockedCvOnWhatsApp } from "@/lib/whatsappResumeBuilder";

export const runtime = "nodejs";
export const maxDuration = 60;
const headers = { "Cache-Control": "private, no-store" };

export async function GET(_request, { params }) {
  if ((await getServerSession(authOptions))?.user?.role !== "admin") {
    return new Response("Forbidden", { status: 403, headers });
  }
  const { id } = await params;
  const db = (await clientPromise).db();
  const version = await db.collection("cv_versions").findOne({ _id: id, expiresAt: { $gt: new Date() } });
  if (!version) return new Response("CV not found", { status: 404 });
  if (!version.pdf) return new Response("PDF has not been generated yet", { status: 409 });
  return cvPdfResponse(version);
}

export async function POST(request, { params }) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403, headers });
  const { action, code } = (await request.json().catch(() => null)) || {};
  if (action !== "release") return Response.json({ error: "Unsupported action" }, { status: 400, headers });
  const { id } = await params;
  const db = (await clientPromise).db();
  if (!await verifyCvReleaseCode(db, code)) return Response.json({ error: "Incorrect release code." }, { status: 403, headers });
  const version = await db.collection("cv_versions").findOne({ _id: id, expiresAt: { $gt: new Date() } }, { projection: { pdf: 0, accessKey: 0 } });
  if (!version) return Response.json({ error: "CV not found" }, { status: 404, headers });
  if (!version.priceCents) return Response.json({ error: "This CV already has no payment requirement." }, { status: 409, headers });
  const order = await releaseCvWithoutPayment(db, version, session.user.phoneNumber || session.user.id || null);
  if (!order) return Response.json({ error: "This CV has an active or settled Paynow order." }, { status: 409, headers });
  const delivery = order.whatsappDelivery === "sent" ? "sent" : await sendUnlockedCvOnWhatsApp(db, order).catch(() => "pending");
  return Response.json({ released: true, delivery }, { headers });
}
