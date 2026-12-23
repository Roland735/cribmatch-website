import mongoose from "mongoose";
import Message from "@/lib/Message";
import { DAY_MS, HISTORY_DAYS, WHATSAPP_HISTORY } from "@/lib/cvWhatsAppHistory";

export async function hasWhatsAppHistory(phoneCandidates) {
  const digits = [...new Set(phoneCandidates.map((phone) => phone.replace(/\D/g, "")).filter(Boolean))];
  if (!digits.length) return false;

  const [legacy, cv] = await Promise.all([
    Message.exists({ phone: { $in: digits } }),
    mongoose.connection.collection(WHATSAPP_HISTORY).findOne({
      phone: { $in: digits },
      direction: "inbound",
      createdAt: { $gte: new Date(Date.now() - HISTORY_DAYS * DAY_MS) },
    }, { projection: { _id: 1 } }),
  ]);
  return Boolean(legacy || cv);
}
