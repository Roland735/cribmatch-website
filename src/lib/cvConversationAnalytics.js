import { CV_PAID_STATUSES } from "@/lib/cvPayments";
import { DAY_MS, HISTORY_DAYS, WHATSAPP_HISTORY } from "@/lib/cvWhatsAppHistory";

export const TIME_ZONE = "Africa/Harare";
export const PAGE_SIZE = 20;
export const TRANSCRIPT_PAGE_SIZE = 40;
export const STAGES = {
  started: { label: "First message", next: "Send the CV form" },
  form: { label: "CV form sent", next: "Submit the CV form" },
  free: { label: "Free CV submitted", next: "Send the PDF" },
  submitted: { label: "CV submitted", next: "Start payment" },
  checkout: { label: "Payment started", next: "Confirm payment" },
  paid: { label: "Payment confirmed", next: "Send the PDF" },
  waived: { label: "Released by admin", next: "Send the PDF" },
  completed: { label: "PDF sent" },
};

const countIf = (condition) => ({ $sum: { $cond: [condition, 1, 0] } });
const present = (field) => ({ $gt: [{ $size: field }, 0] });
const delayCutoff = (now) => new Date(now - DAY_MS);
const retentionCutoff = (now) => new Date(now - HISTORY_DAYS * DAY_MS);

function threadPipeline(now, phone, days = HISTORY_DAYS) {
  return [
    { $match: { phone: phone || { $type: "string" }, createdAt: { $gte: retentionCutoff(now) } } },
    { $group: {
      _id: "$phone",
      name: { $max: "$contactName" },
      startedAt: { $min: { $cond: [{ $eq: ["$direction", "inbound"] }, "$createdAt", null] } },
      lastAt: { $max: "$createdAt" },
      messages: { $sum: 1 },
      form: { $max: { $eq: ["$kind", "form"] } },
      submissions: { $addToSet: "$versionId" },
      freeSubmissions: { $addToSet: { $cond: [{ $eq: ["$priceCents", 0] }, "$versionId", null] } },
      freePdfs: { $addToSet: "$freeVersionId" },
    } },
    { $match: { startedAt: { $gte: new Date(now - days * DAY_MS) } } },
    { $set: {
      submitted: present("$submissions"),
      paidSubmissions: { $setDifference: ["$submissions", "$freeSubmissions"] },
      freeComplete: present({ $setIntersection: ["$submissions", "$freePdfs"] }),
    } },
    { $lookup: {
      from: "cv_payment_orders",
      localField: "paidSubmissions",
      foreignField: "_id",
      pipeline: [
        { $match: { channel: "whatsapp" } },
        { $project: { status: 1, method: 1, createdAt: 1, paidAt: 1, updatedAt: 1, whatsappDelivery: 1 } },
        { $sort: { updatedAt: -1 } },
      ],
      as: "orders",
    } },
    { $set: {
      form: { $or: ["$form", "$submitted"] },
      checkout: present({ $filter: { input: "$orders", as: "order", cond: { $ne: ["$$order.status", "waived"] } } }),
      confirmed: { $filter: { input: "$orders", as: "order", cond: { $in: ["$$order.status", CV_PAID_STATUSES] } } },
      released: { $filter: { input: "$orders", as: "order", cond: { $eq: ["$$order.status", "waived"] } } },
    } },
    { $set: {
      paid: present("$confirmed"),
      complete: { $or: ["$freeComplete", { $in: ["sent", "$confirmed.whatsappDelivery"] }, { $in: ["sent", "$released.whatsappDelivery"] }] },
      lastAt: { $max: ["$lastAt", { $max: "$orders.updatedAt" }] },
    } },
    { $set: {
      stage: { $switch: {
        branches: [
          { case: "$complete", then: "completed" },
          { case: "$paid", then: "paid" },
          { case: present("$released"), then: "waived" },
          { case: "$checkout", then: "checkout" },
          { case: present("$paidSubmissions"), then: "submitted" },
          { case: "$submitted", then: "free" },
          { case: "$form", then: "form" },
        ],
        default: "started",
      } },
      status: { $cond: ["$complete", "completed", { $cond: [{ $lte: ["$lastAt", delayCutoff(now)] }, "stalled", "active"] }] },
    } },
  ];
}

export async function loadConversationOverview(db, { now, days, phone, stage, status, page }) {
  const filter = {
    ...(phone && { _id: { $regex: phone } }),
    ...(stage && { stage }),
    ...(status && { status }),
  };
  const [result] = await db.collection(WHATSAPP_HISTORY).aggregate([
    ...threadPipeline(now, null, days),
    { $facet: {
      totals: [{ $group: {
        _id: null,
        started: { $sum: 1 },
        form: countIf("$form"),
        submitted: countIf("$submitted"),
        checkout: countIf("$checkout"),
        paid: countIf("$paid"),
        completed: countIf("$complete"),
        stalled: countIf({ $eq: ["$status", "stalled"] }),
      } }],
      trend: [
        { $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$startedAt", timezone: TIME_ZONE } },
          started: { $sum: 1 },
          paid: countIf("$paid"),
        } },
        { $sort: { _id: 1 } },
      ],
      dropoff: [
        { $match: { status: "stalled" } },
        { $group: { _id: "$stage", count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
      ],
      conversations: [
        { $match: filter },
        { $sort: { lastAt: -1, _id: 1 } },
        { $skip: (page - 1) * PAGE_SIZE },
        { $limit: PAGE_SIZE + 1 },
        { $project: { name: 1, stage: 1, status: 1, lastAt: 1, messages: 1, paid: 1 } },
      ],
    } },
  ]).toArray();
  return {
    totals: result.totals[0] || {},
    trend: result.trend,
    dropoff: result.dropoff,
    conversations: result.conversations,
  };
}

export async function loadConversation(db, phone, page, now) {
  const history = db.collection(WHATSAPP_HISTORY);
  const [thread, messages] = await Promise.all([
    history.aggregate(threadPipeline(now, phone)).next(),
    history.find({ phone, createdAt: { $gte: retentionCutoff(now) } })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * TRANSCRIPT_PAGE_SIZE)
      .limit(TRANSCRIPT_PAGE_SIZE + 1)
      .toArray(),
  ]);
  return { thread, messages };
}
