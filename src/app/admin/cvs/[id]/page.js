import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { cvReleaseCodeIsSet, RELEASE_ELIGIBLE_PAYMENT_STATUSES } from "@/lib/cvAdminRelease";
import CvReleaseForm from "./CvReleaseForm";

function label(key) {
  return key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").replace(/^./, (first) => first.toUpperCase());
}

function Answers({ value }) {
  const items = Object.entries(value || {}).filter(([, field]) => field !== "" && field != null && (!Array.isArray(field) || field.length));
  return <dl className="space-y-3">{items.map(([key, field]) => <div key={key}>
    <dt className="text-sm font-semibold text-slate-300">{label(key)}</dt>
    <dd className="mt-0.5 break-words text-sm">{Array.isArray(field)
      ? field.every((item) => typeof item !== "object") ? field.join(", ") : <div className="space-y-4">{field.map((item, index) => <div key={index} className="border-l border-white/15 pl-3"><Answers value={item} /></div>)}</div>
      : typeof field === "object" ? <div className="mt-2 border-l border-white/15 pl-3"><Answers value={field} /></div>
        : typeof field === "boolean" ? field ? "Yes" : "No" : <span className="whitespace-pre-wrap">{field}</span>}</dd>
  </div>)}</dl>;
}

export default async function AdminCvDetail({ params }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  if (session.user.role !== "admin") redirect("/dashboard");
  const { id } = await params;
  const db = (await clientPromise).db();
  const [version, candidate, order, codeConfigured] = await Promise.all([
    db.collection("cv_versions").findOne({ _id: id, expiresAt: { $gt: new Date() } }, { projection: { pdf: 0, accessKey: 0 } }),
    db.collection("cv_candidate_facts").findOne({ versionId: id }, { projection: { facts: 1 } }),
    db.collection("cv_payment_orders").findOne({ _id: id }, { projection: { status: 1, priceCents: 1, paynowReference: 1, paidAt: 1, whatsappDelivery: 1, waivedAt: 1 } }),
    cvReleaseCodeIsSet(db),
  ]);
  if (!version) notFound();
  const facts = candidate?.facts;
  const waived = order?.status === "waived";
  const whatsapp = version.channel === "whatsapp";
  const retryDelivery = waived && whatsapp && order.whatsappDelivery !== "sent";
  const canRelease = Boolean(version.priceCents) && (!order || RELEASE_ELIGIBLE_PAYMENT_STATUSES.includes(order.status) || retryDelivery);
  return <div className="space-y-6">
    <Link href="/admin/cvs" className="text-sm underline">Back to CV dashboard</Link>
    <header><h1 className="mt-3 text-3xl font-bold">{facts?.candidate?.fullName || facts?.fullName || "CV submission"}</h1>
      <p className="mt-2 capitalize text-slate-300">{waived ? "Released by admin" : order?.status || (version.priceCents ? "unpaid" : "free")}{order?.priceCents && !waived ? " · USD " + (order.priceCents / 100).toFixed(2) : ""}</p>
      {order?.waivedAt && <p className="mt-1 text-sm text-slate-400">Released on {order.waivedAt.toISOString().slice(0, 10)}</p>}
      {order?.paidAt && <p className="mt-1 text-sm text-slate-400">First confirmed on {order.paidAt.toISOString().slice(0, 10)}</p>}
      {order?.whatsappDelivery === "sent" && <p className="mt-1 text-sm text-slate-400">PDF sent on WhatsApp</p>}
      {order?.paynowReference && <p className="mt-1 text-sm text-slate-400">Paynow reference {order.paynowReference}</p>}
      {version.status !== "awaiting payment" && <a className="mt-4 inline-flex rounded-xl border border-white/20 px-4 py-2 font-semibold" href={"/api/admin/cvs/" + id} download>Download generated PDF</a>}
    </header>
    {canRelease && codeConfigured && <CvReleaseForm id={id} retry={retryDelivery} whatsapp={whatsapp} />}
    <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_1fr]">
      <section className="rounded-xl border border-white/10 p-4"><h2 className="mb-4 text-xl font-semibold">Submitted information</h2>
        {facts ? <Answers value={facts} /> : <p className="text-sm text-slate-400">No candidate details are available for this version.</p>}
      </section>
      {version.status === "awaiting payment" ? <p className="rounded-xl border border-white/10 p-4">{waived ? "The PDF is being prepared." : "The PDF is generated after payment or an admin release."}</p> : <iframe title="Generated CV" className="h-[80vh] w-full rounded-xl bg-white" src={"/api/admin/cvs/" + id} />}
    </div>
  </div>;
}
