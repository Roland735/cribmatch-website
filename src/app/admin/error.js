"use client";

export default function AdminError({ reset }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#111a22] p-6">
      <h1 className="text-xl font-semibold">Couldn’t load this page</h1>
      <p className="mt-2 text-sm text-slate-400">Try loading the admin page again.</p>
      <button type="button" className="mt-4 rounded-lg bg-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-950" onClick={reset}>Retry</button>
    </section>
  );
}
