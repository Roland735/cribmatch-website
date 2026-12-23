import Link from "next/link";
import LoginClient from "./LoginClient";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }) {
  const params = await searchParams;
  const destination = typeof params?.callbackUrl === "string" ? params.callbackUrl : "";
  const callbackUrl = /^\/(?![\/\\])/.test(destination) ? destination : "/dashboard";

  return (
    <main className="mx-auto grid max-w-5xl gap-12 px-5 py-12 sm:px-8 lg:grid-cols-2 lg:items-center lg:py-20">
      <section>
        <h1 className="max-w-sm text-4xl font-bold tracking-tight sm:text-5xl">Sign in to CribMatch</h1>
        <p className="mt-4 max-w-sm text-sm leading-7 text-slate-300">Access your CribMatch account or sign in to manage CV conversations and payments as an admin.</p>
        <Link href="/#how-it-works" className="mt-5 inline-flex text-sm font-semibold text-emerald-300 hover:underline">See how the CV builder works →</Link>
      </section>
      <section aria-label="Account sign-in" className="min-w-0 rounded-3xl border border-white/10 bg-[#101c1c] p-5 sm:p-7">
        <LoginClient callbackUrl={callbackUrl} />
        <Link href="/contact" className="mt-5 inline-block text-sm text-emerald-200 hover:underline">Contact support</Link>
      </section>
    </main>
  );
}
