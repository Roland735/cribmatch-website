"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin navigation" className="flex gap-2 lg:flex-col">
      {[
        { href: "/admin", label: "Conversations", glyph: "◫" },
        { href: "/admin/cvs", label: "CVs & payments", glyph: "▤" },
      ].map(({ href, label, glyph }) => {
        const active = href === "/admin"
          ? pathname === href || pathname.startsWith("/admin/conversations")
          : pathname.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${active ? "bg-emerald-300/10 text-emerald-200" : "text-slate-300 hover:bg-white/5 hover:text-white"}`}>
            <span aria-hidden="true" className="hidden text-lg leading-none sm:inline">{glyph}</span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
