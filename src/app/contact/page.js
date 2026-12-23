export const metadata = { title: "Contact" };

export default function Contact() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-16 sm:px-8">
      <h1 className="text-4xl font-bold tracking-tight">Contact CribMatch</h1>
      <p className="mt-3 text-slate-300">Get help with your CV, WhatsApp form or payment.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <h2 className="font-semibold">WhatsApp</h2>
          <p className="mt-2 text-sm text-slate-300">Message us at +263 77 115 0713.</p>
          <a href="https://wa.me/263771150713" target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex rounded-full bg-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-950">Open WhatsApp</a>
        </section>
        <section className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <h2 className="font-semibold">Email</h2>
          <p className="mt-2 text-sm text-slate-300">For partnerships and other enquiries.</p>
          <a href="mailto:rolandmungure@cribmatch.org" className="mt-4 inline-block break-all text-sm font-medium text-emerald-200 hover:underline">rolandmungure@cribmatch.org</a>
        </section>
      </div>
    </main>
  );
}
