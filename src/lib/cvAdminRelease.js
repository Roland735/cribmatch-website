import { hashPassword, verifyPassword } from "@/lib/auth";

const settingsId = "cv-payment-release";
export const MIN_RELEASE_CODE_LENGTH = 12;
export const MAX_RELEASE_CODE_LENGTH = 128;
export const RELEASE_ELIGIBLE_PAYMENT_STATUSES = ["cancelled", "checkout failed"];

export async function cvReleaseCodeIsSet(db) {
  return Boolean(await db.collection("cv_settings").findOne({ _id: settingsId }, { projection: { _id: 1 } }));
}

export async function saveCvReleaseCode(db, code, admin) {
  const password = await hashPassword(code);
  await db.collection("cv_settings").updateOne({ _id: settingsId }, {
    $set: { password, updatedBy: admin, updatedAt: new Date() },
  }, { upsert: true });
}

export async function removeCvReleaseCode(db) {
  await db.collection("cv_settings").deleteOne({ _id: settingsId });
}

export async function verifyCvReleaseCode(db, code) {
  if (typeof code !== "string" || code.length < MIN_RELEASE_CODE_LENGTH || code.length > MAX_RELEASE_CODE_LENGTH) return false;
  const settings = await db.collection("cv_settings").findOne({ _id: settingsId }, { projection: { password: 1 } });
  return verifyPassword(code, settings?.password);
}

export async function releaseCvWithoutPayment(db, version, admin) {
  const orders = db.collection("cv_payment_orders");
  const now = new Date();
  const release = {
    _id: version._id, channel: version.channel, status: "waived", priceCents: version.priceCents, currency: "USD",
    createdAt: now, updatedAt: now, waivedAt: now, waivedBy: admin,
  };
  // The unique order ID makes release and the start of a Paynow order mutually exclusive.
  try {
    await orders.insertOne(release);
    return release;
  } catch (error) {
    if (error?.code !== 11000) throw error;
  }
  const replaced = await orders.findOneAndReplace({
    _id: version._id, status: { $in: RELEASE_ELIGIBLE_PAYMENT_STATUSES },
  }, release, { returnDocument: "after" });
  if (replaced) return replaced;
  const current = await orders.findOne({ _id: version._id });
  return current?.status === "waived" ? current : null;
}
