import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-20">
      <h1 className="text-4xl font-bold tracking-tight">Page not found</h1>
      <p className="mt-3 text-slate-300">The page you’re looking for is unavailable.</p>
      <div className="mt-6 flex flex-wrap gap-4 text-sm font-semibold">
        <Link href="/" className="rounded-full bg-emerald-300 px-5 py-2.5 text-emerald-950">Back to CribMatch</Link>
        <Link href="/contact" className="rounded-full border border-white/15 px-5 py-2.5">Contact support</Link>
      </div>
    </main>
  );
}
