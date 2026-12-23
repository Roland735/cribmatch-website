import Link from "next/link";
import SignOutButton from "../SignOutButton";
import AdminNav from "./AdminNav";
import { requireAdmin } from "./adminSession";

export default async function AdminLayout({ children }) {
  const user = await requireAdmin();

  return (
    <div className="min-h-screen bg-[#0b1118] text-slate-50 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)]">
      <aside className="border-b border-white/10 bg-[#0e171e] px-4 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-3 py-4 lg:mb-6 lg:px-1 lg:py-6">
          <Link href="/admin" className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-lg bg-emerald-300 text-xs font-extrabold text-emerald-950">CM</span>
            <span className="leading-tight">
              <span className="block text-sm font-bold">CribMatch</span>
              <span className="text-xs text-slate-400">Admin console</span>
            </span>
          </Link>
          <SignOutButton className="rounded-lg px-2 py-2 text-sm text-slate-300 hover:bg-white/5 lg:hidden" />
        </div>
        <div className="pb-3 lg:pb-0"><AdminNav /></div>
        <div className="mt-auto hidden space-y-2 border-t border-white/10 py-4 lg:block">
          <Link href="/" className="block rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5">View website <span aria-hidden="true">↗</span></Link>
          <SignOutButton className="w-full rounded-lg px-3 py-2 text-left text-sm text-slate-300 hover:bg-white/5" />
        </div>
      </aside>
      <div className="min-w-0">
        <header className="hidden border-b border-white/10 bg-[#0e171e] lg:block">
          <div className="mx-auto flex h-16 max-w-[90rem] items-center justify-between px-8">
            <Link href="/admin" className="text-sm font-medium text-slate-400 hover:text-white">CribMatch Admin</Link>
            <div className="flex items-center gap-3">
              <span className="grid size-8 place-items-center rounded-full bg-white/10 text-xs font-bold text-emerald-200" aria-hidden="true">{(user.name?.trim()[0] || "A").toUpperCase()}</span>
              <span className="text-sm font-medium text-slate-200">{user.name || user.phoneNumber || "Admin"}</span>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[90rem] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
