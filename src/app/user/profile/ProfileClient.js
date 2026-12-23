"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";

export default function ProfileClient() {
  const { update } = useSession();
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const request = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/user/profile", { signal: request.signal });
        const payload = await response.json();
        if (!response.ok) throw Error(payload.error || "Could not load your profile.");
        setProfile(payload.user);
        setName(payload.user.name);
      } catch (err) {
        if (!request.signal.aborted) setError(err.message);
      }
    }
    load();
    return () => request.abort();
  }, []);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setNotice("");
    setError("");
    try {
      const response = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const payload = await response.json();
      if (!response.ok) throw Error(payload.error || "Could not save your profile.");
      setName(payload.user.name);
      setNotice("Profile saved.");
      await update();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-5 sm:p-6">
      {profile ? (
        <form onSubmit={save} className="space-y-4">
          <p className="text-sm text-slate-300">{profile.phoneNumber}</p>
          <label className="block text-sm font-medium">
            Name
            <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" className="mt-2 w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-white" />
          </label>
          <button type="submit" disabled={saving} className="rounded-lg bg-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-950 disabled:opacity-60">
            {saving ? "Saving…" : "Save profile"}
          </button>
        </form>
      ) : !error && <p role="status" className="text-sm text-slate-300">Loading profile…</p>}
      {notice && <p role="status" className="mt-3 text-sm text-emerald-200">{notice}</p>}
      {error && <p role="alert" className="mt-3 text-sm text-rose-200">{error}</p>}
    </div>
  );
}
