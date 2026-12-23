export const WHATSAPP_HISTORY = "cv_whatsapp_received_messages";
export const HISTORY_DAYS = 30;
export const DAY_MS = 86400000;

function transcriptText(value) {
  return String(value || "")
    .replace(/([?&]key=)[^\s&#]+/gi, "$1[hidden]")
    .replace(/^\s*\d{4,8}\s*$/, "[Code hidden]");
}

export function inboundHistory(message, receivedAt = new Date()) {
  const sentAt = new Date(Number(message.timestamp) * 1000);
  const createdAt = sentAt.getTime() > 0 && sentAt <= receivedAt ? sentAt : receivedAt;
  return {
    _id: message.id,
    phone: message.from,
    contactName: message.contactName || "",
    direction: "inbound",
    kind: message.kind,
    text: message.flowReply ? "Submitted the CV form" : transcriptText(message.displayText || message.text),
    ...(message.filename ? { filename: message.filename } : {}),
    createdAt,
  };
}

export async function recordOutbound(db, phone, content, messageId, freeVersionId) {
  if (!messageId) return;
  const { text, interactive, document, type } = content;
  await db.collection(WHATSAPP_HISTORY).updateOne({ _id: "out:" + messageId }, {
    $setOnInsert: {
      phone,
      direction: "outbound",
      kind: interactive?.type === "flow" ? "form" : type,
      text: transcriptText(text?.body || interactive?.body?.text || document?.caption),
      options: interactive?.action?.buttons?.map(({ reply }) => reply.title)
        || (interactive?.action?.parameters?.flow_cta ? [interactive.action.parameters.flow_cta] : []),
      filename: document?.filename || "",
      ...(freeVersionId ? { freeVersionId } : {}),
      createdAt: new Date(),
    },
  }, { upsert: true });
}

export async function recordSubmission(db, inboundId, version) {
  await db.collection(WHATSAPP_HISTORY).updateOne({ _id: inboundId, phone: version.phoneDigits }, {
    $set: { versionId: version._id, priceCents: version.priceCents },
  });
}

export async function eraseWhatsAppHistory(db, phone) {
  // Keep opaque message IDs and dates so a retry won't replay a deleted chat.
  await db.collection(WHATSAPP_HISTORY).updateMany({ phone }, {
    $unset: {
      phone: "", contactName: "", direction: "", kind: "", text: "", filename: "",
      options: "", versionId: "", priceCents: "", freeVersionId: "",
    },
  });
}
