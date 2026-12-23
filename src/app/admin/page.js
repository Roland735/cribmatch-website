import Link from "next/link";
import clientPromise from "@/lib/mongodb";
import { DAY_MS } from "@/lib/cvWhatsAppHistory";
import { loadConversationOverview, PAGE_SIZE, STAGES, TIME_ZONE } from "@/lib/cvConversationAnalytics";
import { requireAdmin } from "./adminSession";
import { control, count, dateTime, field, pageNumber, panel, percent, primaryButton, quietLink, statuses } from "./conversationDisplay";

export const metadata = { title: "WhatsApp conversations" };
export const dynamic = "force-dynamic";

const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const shortDate = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, day: "numeric", month: "short" });

function ActivityChart({ trend, days, now }) {
  const first = now.getTime() - days * DAY_MS;
  const byDay = new Map(trend.map((row) => [row._id, row]));
  const dates = Array.from({ length: days + 1 }, (_, i) => new Date(first + i * DAY_MS));
  const peak = Math.max(1, ...trend.map(({ started }) => started));
  return (
    <section className={panel + " p-5 sm:p-6"}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Conversation activity</h2>
          <p className="mt-1 text-sm text-slate-400">By day the conversation started</p>
        </div>
        <div className="flex gap-3 text-xs text-slate-300">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-emerald-800" /> Started</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-emerald-300" /> Paid</span>
        </div>
      </div>
      {trend.length ? (
        <div className="mt-5">
          <div className="relative flex h-36 items-end gap-1 overflow-hidden border-b border-white/15 px-1 sm:gap-2" role="group" aria-label="Daily conversation counts">
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-evenly" aria-hidden="true">
              <span className="border-t border-white/8" /><span className="border-t border-white/8" /><span className="border-t border-white/8" />
            </div>
            {dates.map((date) => {
              const key = dayKey.format(date);
              const day = byDay.get(key) || {};
              const label = shortDate.format(date) + " · " + (day.started || 0) + " started · " + (day.paid || 0) + " paid";
              return (
                <div key={key} tabIndex={day.started ? 0 : undefined} title={label} aria-label={label}
                  className="relative flex h-full min-w-0 flex-1 items-end justify-center rounded-t-sm focus-visible:outline-emerald-300">
                  <div style={{ height: ((day.started || 0) / peak * 100) + "%" }} className="relative w-full max-w-9 rounded-t-sm bg-emerald-800">
                    <div style={{ height: (day.started ? day.paid / day.started * 100 : 0) + "%" }} className="absolute inset-x-0 bottom-0 rounded-t-sm bg-emerald-300" />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between text-xs text-slate-400">
            <span>{shortDate.format(dates[0])}</span><span>{shortDate.format(now)}</span>
          </div>
        </div>
      ) : <p className="grid h-44 place-items-center text-sm text-slate-400">Daily activity will appear after the first message.</p>}
    </section>
  );
}

function Funnel({ totals, dropoff, dropoffHref }) {
  const steps = [
    ["started", "First message"],
    ["form", "CV form sent"],
    ["submitted", "CV submitted"],
    ["completed", "PDF sent on WhatsApp"],
  ];
  return (
    <section className={panel + " p-5 sm:p-6"}>
      <h2 className="font-semibold">CV funnel</h2>
      <p className="mt-1 text-sm text-slate-400">Share of conversations reaching each step</p>
      <ol className="mt-4 space-y-3">
        {steps.map(([key, label], index) => {
          const value = totals[key] || 0;
          const prior = index ? totals[steps[index - 1][0]] : 0;
          return (
            <li key={key}>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 text-xs">
                <span className="text-slate-200">{label}</span>
                <span className="tabular-nums text-slate-400">
                  {count.format(value)} · {percent(value, totals.started)}
                  {prior > 0 && index > 0 && <span title="Share of the prior step"> · {percent(value, prior)} from prior</span>}
                </span>
              </div>
              <div aria-hidden="true" className="h-1.5 rounded-full bg-white/8">
                <div className="h-full rounded-full bg-emerald-300" style={{ width: totals.started ? (value / totals.started * 100) + "%" : 0 }} />
              </div>
            </li>
          );
        })}
      </ol>
      {dropoff.length > 0 && (
        <div className="mt-5 border-t border-white/10 pt-3">
          <h3 className="text-sm font-medium text-slate-200">Stalled by step</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {dropoff.map(({ _id, count: stalled }) => (
              <li key={_id}>
                <Link href={dropoffHref(_id)} className="inline-flex rounded-md bg-amber-300/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-300/20">
                  {STAGES[_id].label} · {count.format(stalled)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Status({ value }) {
  const status = statuses[value];
  return <span className={"inline-flex rounded-full px-2.5 py-1 text-xs font-medium " + status.color}>{status.label}</span>;
}

export default async function AdminPage({ searchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const days = [7, 14, 30].includes(Number(params.days)) ? Number(params.days) : 30;
  const stage = Object.hasOwn(STAGES, field(params.stage)) ? params.stage : "";
  const status = Object.hasOwn(statuses, field(params.status)) ? params.status : "";
  const phone = field(params.phone).replace(/\D/g, "").slice(0, 15).replace(/^0(?=7\d{8}$)/, "263");
  const page = pageNumber(params.page);
  const now = new Date();
  const db = (await clientPromise).db();
  const { totals, trend, dropoff, conversations } = await loadConversationOverview(db, { now, days, phone, stage, status, page });
  const url = ({ anchor, ...overrides } = {}) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries({ days, phone, stage, status, ...overrides })) {
      if (value) query.set(key, value);
    }
    return "/admin?" + query.toString() + (anchor ? "#conversations" : "");
  };
  const stats = [
    ["Conversations started", count.format(totals.started || 0), "Unique WhatsApp contacts"],
    ["Paid conversion", percent(totals.paid || 0, totals.started), count.format(totals.paid || 0) + " confirmed by Paynow"],
    ["CVs completed", count.format(totals.completed || 0), totals.started ? percent(totals.completed || 0, totals.started) + " of conversations had a PDF sent" : "PDFs sent on WhatsApp"],
    ["Stalled conversations", count.format(totals.stalled || 0), "Unfinished after 24 hours of inactivity"],
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">WhatsApp conversations</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">Follow each conversation from first message through CV submission, payment and PDF delivery.</p>
        </div>
        <nav aria-label="Analytics date range" className="flex rounded-lg border border-white/10 bg-[#111a22] p-1 text-sm">
          {[7, 14, 30].map((range) => (
            <Link key={range} href={url({ days: range })} aria-current={days === range ? "true" : undefined}
              className={"rounded-md px-3 py-1.5 " + (days === range ? "bg-white/10 font-semibold text-white" : "text-slate-400 hover:text-white")}>{range} days</Link>
          ))}
        </nav>
      </header>

      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map(([label, value, detail], index) => (
          <div key={label} className={panel + " min-w-0 p-4 sm:p-5"}>
            <dt className="text-sm font-medium text-slate-300">{label}</dt>
            <dd className={"mt-2 text-2xl font-bold tracking-tight tabular-nums sm:text-3xl " + (index === 1 ? "text-emerald-300" : index === 3 && totals.stalled ? "text-amber-200" : "text-white")}>{value}</dd>
            <dd className="mt-2 text-xs leading-5 text-slate-400">{detail}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <ActivityChart trend={trend} days={days} now={now} />
        <Funnel totals={totals} dropoff={dropoff} dropoffHref={(step) => url({ phone: "", stage: step, status: "stalled", anchor: true })} />
      </div>

      <section id="conversations" className={panel + " scroll-mt-4"}>
        <div className="flex flex-wrap justify-between gap-4 p-5 sm:p-6">
          <div>
            <h2 className="text-lg font-semibold">Conversations</h2>
            <p className="mt-1 text-sm text-slate-400">{count.format(totals.checkout || 0)} started checkout · {count.format(totals.paid || 0)} confirmed payment</p>
          </div>
          <form action="/admin#conversations" className="flex w-full flex-wrap items-center gap-2 xl:w-auto">
            <input type="hidden" name="days" value={days} />
            <input className={control + " min-w-24 flex-1 xl:w-36"} name="phone" type="search" defaultValue={field(params.phone)} placeholder="Phone number" aria-label="Search by phone number" />
            <select className={control} name="status" defaultValue={status} aria-label="Conversation status">
              <option value="">All statuses</option>
              {Object.entries(statuses).map(([key, option]) => <option key={key} value={key}>{option.label}</option>)}
            </select>
            <select className={control} name="stage" defaultValue={stage} aria-label="Conversation stage">
              <option value="">All stages</option>
              {Object.entries(STAGES).map(([key, option]) => <option key={key} value={key}>{option.label}</option>)}
            </select>
            <button className={primaryButton} type="submit">Apply</button>
            {(phone || stage || status) && <Link href={url({ phone: "", stage: "", status: "", anchor: true })} className={quietLink}>Clear</Link>}
          </form>
        </div>
        {conversations.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-y border-white/8 bg-white/[0.025] text-xs text-slate-400">
                <tr>{["Contact", "Furthest step", "Status", "Last activity"].map((label) => <th key={label} scope="col" className="whitespace-nowrap px-4 py-3 font-medium sm:px-6">{label}</th>)}</tr>
              </thead>
              <tbody>
                {conversations.slice(0, PAGE_SIZE).map((row) => (
                  <tr key={row._id} className="border-b border-white/8 last:border-b-0 hover:bg-white/[0.025]">
                    <td className="px-4 py-3.5 sm:px-6">
                      <Link href={"/admin/conversations/" + row._id + "?" + new URLSearchParams({ days, stage, status, phone, page })} prefetch={false} className="font-semibold text-emerald-200 hover:underline">{row.name || "+" + row._id}<span className="sr-only"> — Open transcript</span></Link>
                      <div className="mt-1 whitespace-nowrap text-xs text-slate-400">{row.name ? "+" + row._id + " · " : ""}{count.format(row.messages)} messages</div>
                    </td>
                    <td className="min-w-36 px-4 py-3.5 text-slate-200 sm:px-6">{STAGES[row.stage].label}</td>
                    <td className="px-4 py-3.5 sm:px-6"><Status value={row.status} /></td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-slate-400 sm:px-6"><time dateTime={row.lastAt.toISOString()}>{dateTime.format(row.lastAt)}</time></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="border-t border-white/10 p-7 text-sm text-slate-400">{phone || stage || status || page > 1 ? "No conversations match this view." : "No WhatsApp conversations captured in this date range."}</p>}
        {(page > 1 || conversations.length > PAGE_SIZE) && (
          <nav className="flex items-center gap-3 border-t border-white/10 px-5 py-4 text-sm text-slate-400" aria-label="Conversation pages">
            {page > 1 && <Link className={quietLink} href={url({ page: page - 1, anchor: true })}>Previous</Link>}
            <span>Page {page}</span>
            {conversations.length > PAGE_SIZE && <Link className={quietLink} href={url({ page: page + 1, anchor: true })}>Next</Link>}
          </nav>
        )}
      </section>
      <p className="text-xs leading-5 text-slate-400">Each contact is counted once, from their first retained message. Paid conversion is confirmed payments ÷ conversations started. History is retained for 30 days. WhatsApp reports the form submission, so the last screen viewed inside an unfinished form is unavailable. Times are in Harare.</p>
    </div>
  );
}
