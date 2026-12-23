const settingsId = "cv-pricing";

export function parseCvPriceCents(input) {
  const value = typeof input === "string" ? input.trim() : "";
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(value)) return null;
  const [dollars, cents = ""] = value.split(".");
  return Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
}

export async function getCvPriceCents(db) {
  const settings = await db.collection("cv_settings").findOne({ _id: settingsId }, { projection: { priceCents: 1 } });
  return settings && Number.isSafeInteger(settings.priceCents) && settings.priceCents >= 0 ? settings.priceCents : null;
}

export async function saveCvPriceCents(db, priceCents, admin) {
  await db.collection("cv_settings").updateOne({ _id: settingsId }, {
    $set: { priceCents, updatedAt: new Date(), updatedBy: admin },
  }, { upsert: true });
}
