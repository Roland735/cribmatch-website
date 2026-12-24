import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { CV_PAID_STATUSES, cvPaymentSetup } from "@/lib/cvPayments";
import { getCvPriceCents } from "@/lib/cvPricing";
import { cvReleaseCodeIsSet } from "@/lib/cvAdminRelease";
import CvPriceForm from "./CvPriceForm";
import CvReleaseCodeForm from "./CvReleaseCodeForm";

export const metadata = { title: "CV payments and submissions" };
const perPage = 25;

function money(cents) {
  return new Intl.NumberFormat("en", { style: "currency", currency: "USD" }).format((cents || 0) / 100);
}

export default async function AdminCvsPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  if (session.user.role !== "admin") redirect("/dashboard");
  const { page: requestedPage } = await searchParams;
  const page = Math.max(1, Math.min(1000, Number.parseInt(requestedPage, 10) || 1));
  const db = (await clientPromise).db();
  const orders = db.collection("cv_payment_orders");
  const [priceCents, codeConfigured, gross, submissions, ledger] = await Promise.all([
    getCvPriceCents(db),
    cvReleaseCodeIsSet(db),
    orders.aggregate([
      { $match: { currency: "USD", status: { $in: CV_PAID_STATUSES } } },
      { $group: { _id: null, cents: { $sum: "$priceCents" }, count: { $sum: 1 } } },
    ]).next(),
    db.collection("cv_versions").aggregate([
      { $match: { expiresAt: { $gt: new Date() } } },
      { $sort: { createdAt: -1 } }, { $skip: (page - 1) * perPage }, { $limit: perPage + 1 },
      { $project: { candidateRecordId: 1, createdAt: 1, channel: 1, filename: 1, priceCents: 1, hasPdf: { $eq: [{ $type: "$pdf" }, "binData"] } } },
      { $lookup: { from: "cv_candidate_facts", localField: "candidateRecordId", foreignField: "_id",
        pipeline: [{ $project: { "facts.candidate.fullName": 1, "facts.fullName": 1, "facts.goal.targetRole": 1, "facts.targetRole": 1 } }],
        as: "candidate" } },
      { $lookup: { from: "cv_payment_orders", localField: "_id", foreignField: "_id",
        pipeline: [{ $project: { status: 1, paidAt: 1 } }], as: "order" } },
    ]).toArray(),
    orders.find({ status: { $in: ["paid", "awaiting delivery", "delivered", "refunded", "disputed"] } }, {
      projection: { priceCents: 1, status: 1, paynowReference: 1, channel: 1, updatedAt: 1 },
    }).sort({ updatedAt: -1 }).limit(15).toArray(),
  ]);
  const status = (row) => row.order[0]?.status === "waived" ? "Admin release" : row.order[0]?.status || (row.priceCents ? "unpaid" : "free");
  return <div className="space-y-8">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-3xl font-bold">CV dashboard</h1><p className="mt-2 text-slate-300">Review candidate submissions, generated PDFs and Paynow payments.</p></div>
      <Link href="/cv/preview" className="rounded-xl border border-white/20 px-4 py-2 text-sm font-semibold">Preview a sample CV</Link>
    </header>
    <div className="grid gap-4 lg:grid-cols-2">
      <CvPriceForm priceCents={priceCents} setup={cvPaymentSetup()} />
      <CvReleaseCodeForm initialConfigured={codeConfigured} />
    </div>
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="rounded-xl border border-white/10 bg-white/5 p-5"><p className="text-sm text-slate-300">Gross CV payments confirmed by Paynow</p><p className="mt-2 text-3xl font-semibold">{money(gross?.cents)}</p><p className="mt-2 text-xs text-slate-400">Before fees. Pending, disputed and refunded payments are excluded.</p></div>
      <div className="rounded-xl border border-white/10 bg-white/5 p-5"><p className="text-sm text-slate-300">Confirmed payments</p><p className="mt-2 text-3xl font-semibold">{gross?.count || 0}</p></div>
    </div>
    <section>
      <h2 className="mb-3 text-xl font-semibold">Candidate submissions</h2>
      {submissions.length ? <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-left text-sm">
          <thead className="bg-white/5 text-slate-300"><tr>{["Candidate", "Role", "Channel", "Date", "Payment", "CV"].map((label) => <th key={label} scope="col" className="px-4 py-3">{label}</th>)}</tr></thead>
          <tbody>{submissions.slice(0, perPage).map((row) => {
            const facts = row.candidate[0]?.facts;
            return <tr key={row._id} className="border-t border-white/10">
              <td className="px-4 py-3"><Link className="font-semibold underline" href={"/admin/cvs/" + row._id}>{facts?.candidate?.fullName || facts?.fullName || "View submission"}</Link></td>
              <td className="px-4 py-3">{facts?.goal?.targetRole || facts?.targetRole || "—"}</td>
              <td className="px-4 py-3">{row.channel === "whatsapp" ? "WhatsApp" : "Web"}</td>
              <td className="whitespace-nowrap px-4 py-3">{row.createdAt.toISOString().slice(0, 10)}</td>
              <td className="px-4 py-3 capitalize">{status(row)}{row.priceCents && row.order[0]?.status !== "waived" ? " · " + money(row.priceCents) : ""}</td>
              <td className="px-4 py-3">{row.hasPdf ? <a href={"/api/admin/cvs/" + row._id} className="underline">PDF</a> : "Not generated yet"}</td>
            </tr>;
          })}</tbody>
        </table>
      </div> : <p className="text-sm text-slate-400">No saved submissions on this page.</p>}
      <nav aria-label="CV submissions pages" className="mt-4 flex gap-4 text-sm">
        {page > 1 && <Link href={"/admin/cvs?page=" + (page - 1)}>Previous page</Link>}
        {submissions.length > perPage && <Link href={"/admin/cvs?page=" + (page + 1)}>Next page</Link>}
      </nav>
    </section>
    <section>
      <h2 className="mb-3 text-xl font-semibold">Recent Paynow activity</h2>
      {ledger.length ? <ul className="divide-y divide-white/10 rounded-xl border border-white/10">
        {ledger.map((row) => <li key={row._id} className="flex flex-wrap justify-between gap-3 px-4 py-3 text-sm">
          <span>{row.paynowReference || row._id} · {row.updatedAt.toISOString().slice(0, 10)}</span>
          <span className="capitalize">{row.status} · {money(row.priceCents)}</span>
        </li>)}
      </ul> : <p className="text-sm text-slate-400">No confirmed or reversed Paynow payments yet.</p>}
    </section>
  </div>;
}
