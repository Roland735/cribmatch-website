import { randomUUID } from "node:crypto";
import { Paynow } from "paynow";

const gateway = "https://www.paynow.co.zw/interface/initiatetransaction";
const collected = new Set(["paid", "awaiting delivery", "delivered"]);
const reversed = new Set(["refunded", "disputed", "cancelled"]);
const readStatus = (value) => String(value || "").trim().toLowerCase();
const statusRank = { "awaiting delivery": 1, delivered: 2, paid: 3, disputed: 4, refunded: 5, cancelled: 5 };

export function cvPriceCents() {
  const price = process.env.CV_PRICE_USD?.trim();
  if (!price) return null;
  const cents = parseCents(price);
  if (!cents) throw Error("Invalid CV price configuration");
  return cents;
}

function parseCents(value) {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(String(value))) return null;
  return Math.round(Number(value) * 100);
}

export function cvBaseUrl() {
  const url = new URL(process.env.APP_BASE_URL || process.env.NEXTAUTH_URL || "https://cribmatch.app");
  if (url.protocol !== "https:" && url.hostname !== "localhost") throw Error("Invalid site URL");
  return url.origin;
}

export function cvCheckoutPath(id, key) {
  return "/cv/checkout/" + encodeURIComponent(id) + "?" + new URLSearchParams({ key });
}

function client(resultUrl, returnUrl) {
  const id = process.env.CV_PAYNOW_INTEGRATION_ID || process.env.PAYNOW_INTEGRATION_ID;
  const key = process.env.CV_PAYNOW_INTEGRATION_KEY || process.env.PAYNOW_INTEGRATION_KEY;
  if (!id || !key) throw Error("Paynow credentials are missing");
  return new Paynow(id, key, resultUrl, returnUrl);
}

function paynowUrl(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || !["www.paynow.co.zw", "paynow.co.zw"].includes(url.hostname) ||
    url.username || url.password || url.port) throw Error("Unexpected Paynow URL");
  return url.href;
}

async function gatewayRequest(url, body) {
  const response = await fetch(url, {
    method: "POST", body, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw Error("Paynow request failed");
  return response.text();
}

export async function startCvPayment(db, version) {
  const orders = db.collection("cv_payment_orders");
  const now = new Date();
  const order = {
    _id: version._id, reference: "CV-" + randomUUID(), priceCents: version.priceCents, currency: "USD",
    channel: version.channel || "web", status: "starting", createdAt: now, updatedAt: now,
  };
  try { await orders.insertOne(order); }
  catch (error) {
    if (error?.code !== 11000) throw error;
    const previous = await orders.findOne({ _id: version._id });
    if (previous?.status !== "checkout failed") return previous;
    // A failed initiation never returned a checkout link to the candidate.
    const result = await orders.replaceOne({ _id: order._id, status: "checkout failed" }, order);
    if (!result.modifiedCount) return orders.findOne({ _id: order._id });
  }
  try {
    const base = cvBaseUrl();
    const paynow = client(base + "/api/cv/payment/callback", base + cvCheckoutPath(version._id, version.accessKey));
    const payment = paynow.createPayment(order.reference);
    payment.add("CribMatch CV PDF", order.priceCents / 100);
    const response = paynow.parse(await gatewayRequest(gateway, new URLSearchParams(paynow.build(payment))));
    if (!response?.success) throw Error("Paynow declined checkout");
    const update = {
      status: "pending", pollUrl: paynowUrl(response.pollUrl), checkoutUrl: paynowUrl(response.redirectUrl), updatedAt: new Date(),
    };
    await orders.updateOne({ _id: order._id, reference: order.reference, status: "starting" }, { $set: update });
    return { ...order, ...update };
  } catch {
    await orders.updateOne({ _id: order._id, reference: order.reference, status: "starting" }, { $set: { status: "checkout failed", updatedAt: new Date() } });
    throw Error("Could not start Paynow checkout");
  }
}

export function cvPaymentIsPaid(order) {
  return collected.has(order?.status);
}

export async function applyCvPaymentUpdate(db, raw, expectedOrder) {
  const update = client().parseStatusUpdate(raw);
  const orders = db.collection("cv_payment_orders");
  const order = expectedOrder || await orders.findOne({ reference: update.reference });
  if (!order || order.reference !== update.reference || order.priceCents !== parseCents(update.amount) ||
    !update.paynowReference || (order.paynowReference && order.paynowReference !== update.paynowReference)) {
    throw Error("Payment does not match the CV order");
  }
  const status = readStatus(update.status);
  if (!collected.has(status) && !reversed.has(status)) return order;
  const earlier = Object.keys(statusRank).filter((value) => statusRank[value] > statusRank[status]);
  const now = new Date();
  await orders.updateOne({
    _id: order._id, reference: order.reference, status: { $nin: earlier },
    $or: [{ paynowReference: { $exists: false } }, { paynowReference: update.paynowReference }],
  }, { $set: { status, paynowReference: update.paynowReference, updatedAt: now } });
  if (collected.has(status)) {
    await orders.updateOne({ _id: order._id, status, paidAt: { $exists: false } }, { $set: { paidAt: now } });
  }
  return orders.findOne({ _id: order._id });
}

export async function refreshCvPayment(db, order) {
  if (!order?.pollUrl || reversed.has(order.status)) return order;
  return applyCvPaymentUpdate(db, await gatewayRequest(paynowUrl(order.pollUrl)), order);
}

export function publicCvPayment(order, version) {
  return {
    required: Boolean(version.priceCents),
    amount: version.priceCents ? (version.priceCents / 100).toFixed(2) : null,
    paid: !version.priceCents || cvPaymentIsPaid(order),
    status: order?.status || "unpaid",
    checkoutUrl: order?.status === "pending" ? order.checkoutUrl : null,
  };
}
