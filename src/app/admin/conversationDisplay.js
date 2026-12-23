import { TIME_ZONE } from "@/lib/cvConversationAnalytics";

export const panel = "rounded-2xl border border-white/10 bg-[#111a22]";
export const control = "min-h-10 rounded-lg border border-white/15 bg-[#0c141c] px-3 py-2 text-sm text-slate-100";
export const quietLink = "rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-white/5";
export const primaryButton = "rounded-lg bg-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-emerald-200";
export const statuses = {
  active: { label: "Active", color: "bg-sky-300/10 text-sky-200" },
  stalled: { label: "Stalled", color: "bg-amber-300/10 text-amber-200" },
  completed: { label: "Completed", color: "bg-emerald-300/10 text-emerald-200" },
};
export const count = new Intl.NumberFormat("en");
export const dateTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
});

export function field(value) {
  return typeof value === "string" ? value : "";
}

export function pageNumber(value) {
  const number = Number(field(value));
  return Number.isInteger(number) && number > 0 ? Math.min(number, 1000000) : 1;
}

export function percent(value, total) {
  if (!total) return "—";
  return new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 }).format(value / total);
}
