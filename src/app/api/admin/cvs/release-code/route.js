import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { MAX_RELEASE_CODE_LENGTH, MIN_RELEASE_CODE_LENGTH, removeCvReleaseCode, saveCvReleaseCode } from "@/lib/cvAdminRelease";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };

export async function PATCH(request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403, headers });
  const { code, action } = (await request.json().catch(() => null)) || {};
  const admin = session.user.phoneNumber || session.user.id || null;
  if (action === "remove") {
    await removeCvReleaseCode((await clientPromise).db());
    return Response.json({ configured: false }, { headers });
  }
  if (action !== "set" || typeof code !== "string" || code.length < MIN_RELEASE_CODE_LENGTH ||
      code.length > MAX_RELEASE_CODE_LENGTH || code.trim() !== code || /[\r\n\0]/.test(code)) {
    return Response.json({ error: "Use 12 to 128 characters with no leading or trailing spaces." }, { status: 400, headers });
  }
  await saveCvReleaseCode((await clientPromise).db(), code, admin);
  return Response.json({ configured: true }, { headers });
}
