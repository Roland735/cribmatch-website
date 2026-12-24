import { randomUUID } from "node:crypto";
import { Paynow } from "paynow";

const callbackPath = "/api/cv/payment/callback";
const gateway = "https://www.paynow.co.zw/interface/initiatetransaction";
const mobileGateway = "https://www.paynow.co.zw/interface/remotetransaction";
export const CV_PAID_STATUSES = ["paid", "awaiting delivery", "delivered"];
const collected = new Set(CV_PAID_STATUSES);
const reversed = new Set(["refunded", "disputed", "cancelled"]);
const readStatus = (value) => String(value || "").trim().toLowerCase();
const statusRank = { "awaiting delivery": 1, delivered: 2, paid: 3, disputed: 4, refunded: 5, cancelled: 5 };

function parseCents(value) {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(String(value))) return null;
  return Math.round(Number(value) * 100);
}

function publicHttpsOrigin(value) {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol === "https:" && !url.username && !url.password && url.hostname.includes(".") &&
        !/^(?:\d+\.){3}\d+$/.test(url.hostname) && !/\.(?:local|localhost|internal)$/.test(url.hostname)) return url.origin;
  } catch { /* Try the next configured origin. */ }
  return null;
}

function configuredCvOrigin() {
  const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return [process.env.APP_BASE_URL, process.env.NEXTAUTH_URL, productionHost ? "https://" + productionHost : null]
    .map(publicHttpsOrigin).find(Boolean) || null;
}

function cvMerchantCredentials() {
  const pairs = [
    [process.env.CV_PAYNOW_INTEGRATION_ID, process.env.CV_PAYNOW_INTEGRATION_KEY],
    [process.env.PAYNOW_INTEGRATION_ID, process.env.PAYNOW_INTEGRATION_KEY],
  ];
  return pairs.map((pair) => pair.map((value) => value?.trim())).find(([id, key]) => id && key) || null;
}

export function cvBaseUrl() {
  const origin = configuredCvOrigin();
  if (!origin) throw Error("CV payments need a public HTTPS site URL");
  return origin;
}

export function cvPaymentSetup() {
  const origin = configuredCvOrigin();
  return { credentialsConfigured: Boolean(cvMerchantCredentials()), callbackUrl: origin ? origin + callbackPath : null };
}

export function cvCheckoutPath(id, key) {
  return "/cv/checkout/" + encodeURIComponent(id) + "?" + new URLSearchParams({ key });
}

function client(resultUrl, returnUrl) {
  const credentials = cvMerchantCredentials();
  if (!credentials) throw Error("Paynow credentials are missing");
  return new Paynow(...credentials, resultUrl, returnUrl);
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

export async function startCvPayment(db, version, mobile = null) {
  if (mobile && (!/^07\d{8}$/.test(mobile.phone) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mobile.email))) {
    throw Error("EcoCash requires a local mobile number and a valid email address");
  }
  const orders = db.collection("cv_payment_orders");
  const now = new Date();
  const order = {
    _id: version._id, reference: "CV-" + randomUUID(), priceCents: version.priceCents, currency: "USD",
    channel: version.channel || "web", method: mobile ? "ecocash" : "hosted", status: "starting", createdAt: now, updatedAt: now,
  };
  try { await orders.insertOne(order); }
  catch (error) {
    if (error?.code !== 11000) throw error;
    const previous = await orders.findOne({ _id: version._id });
    if (!["checkout failed", "cancelled"].includes(previous?.status)) return previous;
    const result = await orders.replaceOne({ _id: order._id, reference: previous.reference, status: previous.status }, order);
    if (!result.modifiedCount) return orders.findOne({ _id: order._id });
  }
  let requestSent = false;
  let declined = false;
  try {
    const base = cvBaseUrl();
    const paynow = client(base + callbackPath, base + cvCheckoutPath(version._id, version.accessKey));
    const payment = paynow.createPayment(order.reference, mobile?.email);
    payment.add("CribMatch CV PDF", order.priceCents / 100);
    const payload = mobile ? paynow.buildMobile(payment, mobile.phone, "ecocash") : paynow.build(payment);
    requestSent = true;
    const response = paynow.parse(await gatewayRequest(mobile ? mobileGateway : gateway, new URLSearchParams(payload)));
    if (!response?.success) {
      declined = response?.status === "error";
      throw Error("Paynow declined checkout");
    }
    const update = {
      status: "pending", pollUrl: paynowUrl(response.pollUrl), updatedAt: new Date(),
      ...(mobile ? {} : { checkoutUrl: paynowUrl(response.redirectUrl) }),
    };
    const saved = await orders.updateOne({ _id: order._id, reference: order.reference, status: "starting" }, { $set: update });
    return saved?.modifiedCount === 0 ? orders.findOne({ _id: order._id }) : { ...order, ...update };
  } catch {
    const status = mobile && requestSent && !declined ? "confirmation pending" : "checkout failed";
    await orders.updateOne({ _id: order._id, reference: order.reference, status: "starting" }, { $set: { status, updatedAt: new Date() } });
    if (status === "confirmation pending") return { ...order, status };
    throw Error("Could not start Paynow checkout");
  }
}

export function cvPaymentIsPaid(order) {
  return collected.has(order?.status);
}

export function cvPaymentUnlocks(order) {
  return cvPaymentIsPaid(order) || order?.status === "waived";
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
  if (order?.status === "waived") return { required: false, amount: null, paid: true, status: "ready", checkoutUrl: null };
  return {
    required: Boolean(version.priceCents),
    amount: version.priceCents ? (version.priceCents / 100).toFixed(2) : null,
    paid: !version.priceCents || cvPaymentIsPaid(order),
    status: order?.status || "unpaid",
    checkoutUrl: order?.status === "pending" ? order.checkoutUrl : null,
  };
}
