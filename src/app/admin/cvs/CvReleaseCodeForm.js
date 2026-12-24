"use client";

import { useState } from "react";

export default function CvReleaseCodeForm({ initialConfigured }) {
  const [configured, setConfigured] = useState(initialConfigured);
  const [code, setCode] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function save(action) {
    setSaving(true);
    setNotice("");
    setError("");
    try {
      const response = await fetch("/api/admin/cvs/release-code", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action === "set" ? { action, code } : { action }),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "Could not save the release settings.");
      setConfigured(result.configured);
      setNotice(result.configured ? "Release code saved." : "Release code removed.");
      setCode("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return <section className="rounded-xl border border-white/10 bg-white/5 p-5">
    <h2 className="text-xl font-semibold">Admin release code</h2>
    <p className="mt-2 text-sm text-slate-300">{configured ? "A code is set. Replace it here or use it on a CV submission." : "Set a code to release an individual CV from its submission page."}</p>
    <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); save("set"); }}>
      <label className="grid gap-1.5 text-sm font-semibold">
        {configured ? "New code" : "Release code"}
        <input type="password" autoComplete="new-password" value={code} onChange={(event) => setCode(event.target.value)}
          required minLength={12} maxLength={128} placeholder="At least 12 characters" className="min-w-0 rounded-lg border border-white/15 bg-slate-950 px-3 py-2.5" />
      </label>
      <button type="submit" disabled={saving} className="rounded-lg bg-emerald-300 px-4 py-2.5 text-sm font-semibold text-emerald-950 disabled:opacity-50">Save code</button>
      {configured && <button type="button" disabled={saving} onClick={() => save("remove")} className="rounded-lg border border-white/15 px-4 py-2.5 text-sm font-semibold disabled:opacity-50">Remove code</button>}
    </form>
    {notice && <p role="status" className="mt-3 text-sm text-emerald-200">{notice}</p>}
    {error && <p role="alert" className="mt-3 text-sm text-rose-200">{error}</p>}
  </section>;
}
