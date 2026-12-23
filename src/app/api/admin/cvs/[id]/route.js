import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { cvPdfResponse } from "@/lib/cvVersionAccess";

export const runtime = "nodejs";

export async function GET(_request, { params }) {
  if ((await getServerSession(authOptions))?.user?.role !== "admin") {
    return new Response("Forbidden", { status: 403, headers: { "Cache-Control": "private, no-store" } });
  }
  const { id } = await params;
  const db = (await clientPromise).db();
  const version = await db.collection("cv_versions").findOne({ _id: id, expiresAt: { $gt: new Date() } });
  if (!version) return new Response("CV not found", { status: 404 });
  if (!version.pdf) return new Response("PDF has not been generated yet", { status: 409 });
  return cvPdfResponse(version);
}
