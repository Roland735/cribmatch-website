import Link from "next/link";
import { notFound } from "next/navigation";
import clientPromise from "@/lib/mongodb";
import { loadConversation, STAGES, TRANSCRIPT_PAGE_SIZE } from "@/lib/cvConversationAnalytics";
import { requireAdmin } from "../../adminSession";
import { count, dateTime, field, pageNumber, panel, quietLink, statuses } from "../../conversationDisplay";

export const metadata = { title: "Conversation transcript", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function Message({ message, contact }) {
  const outbound = message.direction === "outbound";
  return (
    <li className={outbound ? "flex justify-end" : "flex justify-start"}>
      <article className={"max-w-[94%] rounded-2xl border px-4 py-3 sm:max-w-[82%] " + (outbound ? "border-emerald-300/15 bg-[#152d29]" : "border-white/10 bg-[#17232e]")}>
        <header className="mb-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className={outbound ? "font-semibold text-emerald-200" : "font-semibold text-slate-200"}>{outbound ? "CribMatch" : contact}</span>
          <time dateTime={message.createdAt.toISOString()} className="text-slate-400">{dateTime.format(message.createdAt)}</time>
        </header>
        <p className="whitespace-pre-wrap text-sm leading-6 break-words text-slate-100 [overflow-wrap:anywhere]">{message.text || "WhatsApp " + message.kind}</p>
        {message.filename && <p className="mt-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-emerald-100 [overflow-wrap:anywhere]">{message.filename}</p>}
        {message.options?.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {message.options.map((option) => <li key={option} className="rounded-md border border-emerald-300/20 px-2 py-1 text-xs text-emerald-100">{option}</li>)}
          </ul>
        )}
        {message.versionId && <Link href={"/admin/cvs/" + message.versionId} prefetch={false} className="mt-2 inline-block text-sm font-medium text-emerald-200 underline">View CV submission</Link>}
      </article>
    </li>
  );
}

export default async function ConversationPage({ params, searchParams }) {
  await requireAdmin();
  const [{ phone }, query] = await Promise.all([params, searchParams]);
  if (!/^\d{1,15}$/.test(phone)) notFound();
  const page = pageNumber(query.messages);
  const db = (await clientPromise).db();
  const { thread, messages } = await loadConversation(db, phone, page, new Date());
  if (!thread) notFound();

  const backQuery = new URLSearchParams();
  for (const key of ["days", "stage", "status", "phone", "page"]) {
    if (field(query[key])) backQuery.set(key, query[key]);
  }
  const back = "/admin?" + backQuery.toString() + "#conversations";
  const transcriptPage = (number) => {
    const next = new URLSearchParams(backQuery);
    next.set("messages", number);
    return "?" + next.toString() + "#transcript";
  };
  const stage = STAGES[thread.stage];
  const status = statuses[thread.status];
  const contact = thread.name || "+" + phone;

  return (
    <div className="space-y-6">
      <header>
        <Link href={back} className="text-sm font-medium text-emerald-200 hover:underline">← All conversations</Link>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <h1 className="break-all text-3xl font-bold tracking-tight">{contact}</h1>
          <span className={"rounded-full px-2.5 py-1 text-xs font-medium " + status.color}>{status.label}</span>
        </div>
        {thread.name && <p className="mt-1 text-sm text-slate-400">+{phone}</p>}
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_16rem] xl:grid-cols-[minmax(0,1fr)_19rem]">
        <aside className={panel + " row-start-1 p-5 lg:col-start-2"}>
          <h2 className="font-semibold">Journey</h2>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm lg:grid-cols-1">
            <div><dt className="text-xs text-slate-400">Furthest step</dt><dd className="mt-1 font-medium">{stage.label}</dd></div>
            {stage.next && <div><dt className="text-xs text-slate-400">Next step</dt><dd className="mt-1 font-medium">{stage.next}</dd></div>}
            <div><dt className="text-xs text-slate-400">Started</dt><dd className="mt-1">{dateTime.format(thread.startedAt)}</dd></div>
            <div><dt className="text-xs text-slate-400">Last activity</dt><dd className="mt-1">{dateTime.format(thread.lastAt)}</dd></div>
          </dl>
          {thread.orders.length > 0 && (
            <div className="mt-5 border-t border-white/10 pt-4">
              <h3 className="text-sm font-semibold">Payment and release activity</h3>
              <ul className="mt-2 space-y-2">
                {thread.orders.map((order) => (
                  <li key={order._id} className="flex flex-wrap justify-between gap-1 text-xs text-slate-300">
                    <Link href={"/admin/cvs/" + order._id} prefetch={false} className="font-medium text-emerald-200 hover:underline">{order.status === "waived" ? "Admin release" : order.method === "ecocash" ? "EcoCash" : "Online checkout"}</Link>
                    <span className="capitalize">{order.status}</span>
                    <span className="w-full text-slate-400">{dateTime.format(order.createdAt)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
        <section id="transcript" className={panel + " min-w-0 scroll-mt-4 lg:col-start-1 lg:row-start-1"}>
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-4 sm:px-6">
            <div>
              <h2 className="font-semibold">Transcript</h2>
              <p className="mt-1 text-xs text-slate-400">{count.format(thread.messages)} messages · Harare time</p>
            </div>
            <nav className="flex flex-wrap gap-2" aria-label="Transcript pages">
              {messages.length > TRANSCRIPT_PAGE_SIZE && <Link className={quietLink} href={transcriptPage(page + 1)}>Older messages</Link>}
              {page > 1 && <Link className={quietLink} href={transcriptPage(page - 1)}>Newer messages</Link>}
            </nav>
          </header>
          {messages.length ? (
            <ol className="space-y-3 p-4 sm:p-6">
              {messages.slice(0, TRANSCRIPT_PAGE_SIZE).reverse().map((message) => <Message key={message._id} message={message} contact={contact} />)}
            </ol>
          ) : <p className="p-6 text-sm text-slate-400">No messages on this page.</p>}
        </section>
      </div>
    </div>
  );
}
