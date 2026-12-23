"use client";
import { useCallback, useEffect, useState } from "react";

export default function CheckoutClient({ id, accessKey }) {
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const submit = useCallback(async (action) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/cv/payment/" + encodeURIComponent(id), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: accessKey, action }),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Could not check payment.");
      setOrder(data);
      if (action === "start" && data.checkoutUrl) window.location.assign(data.checkoutUrl);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }, [id, accessKey]);

  useEffect(() => { submit("check"); }, [submit]);
  const file = "/api/cv/version/" + encodeURIComponent(id) + "?" + new URLSearchParams({ key: accessKey });
  const blocked = ["refunded", "disputed"].includes(order?.status);
  const canPay = ["unpaid", "checkout failed", "cancelled"].includes(order?.status) || Boolean(order?.checkoutUrl);
  return <section className="mx-auto max-w-lg space-y-5 rounded-2xl bg-white p-8 text-slate-950 shadow-sm">
    <div>
      <p className="text-sm font-semibold text-emerald-800">CribMatch CV</p>
      <h1 className="mt-2 text-3xl font-bold">{order?.paid ? order.generating ? "Preparing your CV" : "Your CV is ready" : "Pay for your CV"}</h1>
    </div>
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    {order?.paid && !order.generating ? <a className="inline-flex rounded-xl bg-emerald-800 px-5 py-3 font-semibold text-white" href={file} download>Download PDF</a> : <>
      {order?.generating && <p className="text-sm">Payment confirmed. Your CV is being generated.</p>}
      {!order?.paid && order?.amount && <p className="text-2xl font-semibold">USD {order.amount}</p>}
      {blocked && <p className="text-sm">Payment status: {order.status}. Contact CribMatch if you need help with this payment.</p>}
      {order?.status === "pending" && <p className="text-sm">Paynow is waiting for payment. If you already paid, check the status below.</p>}
      {!blocked && <div className="flex flex-wrap gap-3">
        {canPay && <button type="button" disabled={busy} onClick={() => submit("start")} className="rounded-xl bg-emerald-800 px-5 py-3 font-semibold text-white disabled:opacity-50">{order?.checkoutUrl ? "Continue to Paynow" : "Pay with Paynow"}</button>}
        <button type="button" disabled={busy} onClick={() => submit("check")} className="rounded-xl border border-slate-300 px-5 py-3 font-semibold disabled:opacity-50">{busy ? "Checking…" : "Check payment"}</button>
      </div>}
    </>}
  </section>;
}
