"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function CvReleaseForm({ id, retry, whatsapp }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/cvs/" + encodeURIComponent(id), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "release", code }),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "Could not release this CV.");
      setCode("");
      setNotice(whatsapp && result.delivery !== "sent" ? "CV released. WhatsApp delivery is pending." : "CV released.");
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return <section className="rounded-xl border border-white/10 bg-white/5 p-4">
    <h2 className="font-semibold">{retry ? "Retry WhatsApp delivery" : "Release this CV without payment"}</h2>
    <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={submit}>
      <label className="grid gap-1.5 text-sm font-semibold">Admin release code
        <input type="password" autoComplete="off" value={code} onChange={(event) => setCode(event.target.value)}
          required maxLength={128} className="min-w-0 rounded-lg border border-white/15 bg-slate-950 px-3 py-2.5" />
      </label>
      <button type="submit" disabled={saving} className="rounded-lg bg-emerald-300 px-4 py-2.5 text-sm font-semibold text-emerald-950 disabled:opacity-50">
        {saving ? "Working…" : retry ? "Retry delivery" : "Release CV"}
      </button>
    </form>
    {notice && <p role="status" className="mt-3 text-sm text-emerald-200">{notice}</p>}
    {error && <p role="alert" className="mt-3 text-sm text-rose-200">{error}</p>}
  </section>;
}
