"use client";
import { useState } from "react";

export default function CvPriceForm({ priceCents, setup }) {
  const [price, setPrice] = useState(priceCents === null ? "" : (priceCents / 100).toFixed(2));
  const [savedPrice, setSavedPrice] = useState(priceCents);
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/admin/cvs/pricing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priceUsd: price }),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "The price could not be saved.");
      setSavedPrice(result.priceCents);
      setPrice((result.priceCents / 100).toFixed(2));
      setFeedback({ text: "Price saved. It applies to new CVs." });
    } catch (error) { setFeedback({ text: error.message, error: true }); }
    finally { setSaving(false); }
  }

  const activePrice = savedPrice === null ? "No price set. CVs are currently free." : savedPrice === 0
    ? "New CVs are free." : "New CVs cost USD " + (savedPrice / 100).toFixed(2) + ".";
  return <section className="space-y-4 rounded-xl border border-white/10 bg-white/5 p-5">
    <div>
      <h2 className="text-xl font-semibold">CV price</h2>
      <p className="mt-1 text-sm text-slate-300">{activePrice} Existing CVs keep their original price.</p>
    </div>
    <form onSubmit={save} className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1.5 text-sm font-semibold">Price in USD
        <input name="cvPrice" type="text" inputMode="decimal" placeholder="2.50" maxLength={9} required value={price} onChange={(event) => setPrice(event.target.value)}
          className="w-40 rounded-lg border border-white/20 bg-slate-950 px-3 py-2.5 text-white" />
      </label>
      <button type="submit" disabled={saving} className="rounded-lg bg-violet-200 px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-60">{saving ? "Saving…" : "Save price"}</button>
    </form>
    <p className="text-xs text-slate-400">Set the price to 0 to offer free CVs.</p>
    {feedback && <p role={feedback.error ? "alert" : "status"} className={feedback.error ? "text-sm text-rose-200" : "text-sm text-emerald-200"}>{feedback.text}</p>}
    <div className="space-y-1.5 border-t border-white/10 pt-4 text-sm text-slate-300">
      <p>Paynow credentials: {setup.credentialsConfigured ? "Detected in this deployment." : "Missing from this deployment. Add PAYNOW_INTEGRATION_ID and PAYNOW_INTEGRATION_KEY as server environment variables, then redeploy."}</p>
      <p>Paynow callback: {setup.callbackUrl ? <span className="break-all text-white">{setup.callbackUrl}</span> : "No public HTTPS site URL detected. Set APP_BASE_URL or enable the Vercel system environment variables."}</p>
    </div>
  </section>;
}
