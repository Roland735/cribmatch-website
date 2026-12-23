import { hasWhatsAppHistory } from "@/lib/whatsappAccountHistory";
import { dbConnect, User } from "@/lib/db";
import { getSeedCredentialProfile, normalizePhoneNumber, normalizePhoneNumberCandidates } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const phoneNumber = normalizePhoneNumber(body?.phoneNumber);
  if (!phoneNumber) {
    return Response.json({ error: "Phone number is required" }, { status: 400 });
  }

  await dbConnect();
  const phoneCandidates = normalizePhoneNumberCandidates(phoneNumber);
  const user = await User.findOne({ _id: { $in: phoneCandidates } }).lean();
  const seedProfile = getSeedCredentialProfile(phoneNumber);
  const hasPassword = Boolean(user?.password?.salt && user?.password?.hash);
  const historyExists = await hasWhatsAppHistory(phoneCandidates);
  const requiresPasswordSetup = Boolean(!seedProfile && ((user && !hasPassword) || (!user && historyExists)));

  return Response.json({
    ok: true,
    accountExists: Boolean(user || seedProfile),
    hasPassword: Boolean(hasPassword || seedProfile),
    historyExists,
    requiresPasswordSetup,
  });
}
