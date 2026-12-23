import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import SignOutButton from "../SignOutButton";

export const metadata = { title: "My account" };

export default async function UserPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My account</h1>
          <p className="mt-2 text-sm text-slate-300">Signed in as {session.user.name || session.user.phoneNumber}.</p>
        </div>
        <SignOutButton className="rounded-full border border-white/15 px-4 py-2 text-sm font-medium hover:bg-white/5" />
      </header>
      <div className="flex flex-wrap gap-3">
        <Link href="/cv/build" className="rounded-full bg-emerald-300 px-5 py-2.5 text-sm font-semibold text-emerald-950">Build a CV</Link>
        <Link href="/user/profile" className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold hover:bg-white/5">Edit profile</Link>
        {session.user.role === "admin" && <Link href="/admin" className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold hover:bg-white/5">Admin dashboard</Link>}
      </div>
    </div>
  );
}
