import Link from "next/link";
import { demoAnswerLabels, demoCvAnswers, demoCvSubmission } from "@/lib/cvDemo";

export const metadata = { title: "Preview a complete CV | CribMatch" };
const pdf = "/api/cv/preview";

export default function CvPreviewPage() {
  return <main className="mx-auto max-w-6xl px-4 py-10 text-slate-900">
    <header>
      <p className="font-semibold text-emerald-800">CribMatch CV</p>
      <h1 className="mt-2 text-3xl font-bold">See a completed teacher CV</h1>
      <p className="mt-2 max-w-2xl text-slate-600">This fictional application uses the same answers and PDF layout as the WhatsApp builder. Open each section to see what the candidate entered.</p>
      <div className="mt-5 flex gap-4">
        <a href={pdf} download className="rounded-xl bg-emerald-800 px-4 py-2.5 font-semibold text-white">Download sample PDF</a>
        <Link href="/cv/build" className="rounded-xl border border-slate-300 px-4 py-2.5 font-semibold">Build a CV</Link>
      </div>
    </header>
    <div className="mt-8 grid gap-6 lg:grid-cols-[19rem_1fr]">
      <div className="space-y-3">
        <h2 className="font-bold">Sample form answers</h2>
        {demoCvAnswers.map(([label, keys]) => <details key={label} className="rounded-xl border border-slate-200 bg-white p-4">
          <summary className="cursor-pointer font-semibold">{label}</summary>
          <dl className="mt-3 space-y-3 text-sm">{keys.map((key) => {
            const value = demoCvSubmission[key];
            if (!value) return null;
            return <div key={key}><dt className="font-semibold">{demoAnswerLabels[key] || demoAnswerLabels[key.replace(/_\d+$/, "")]}</dt><dd className="break-words text-slate-600">{value === true ? "Yes" : Array.isArray(value) ? value.join(", ") : value}</dd></div>;
          })}</dl>
        </details>)}
      </div>
      <iframe title="Complete teacher CV PDF" className="h-[75vh] w-full rounded-xl border border-slate-200 bg-slate-100" src={pdf} />
    </div>
  </main>;
}
