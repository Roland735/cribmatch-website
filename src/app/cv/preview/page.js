import Link from "next/link";
import { CV_TEMPLATES } from "@/lib/cvBuilderConfig";
import { demoAnswerLabels, demoCvAnswers, demoCvSubmission } from "@/lib/cvDemo";

export const metadata = { title: "Preview CV templates | CribMatch" };

export default async function CvPreviewPage({ searchParams }) {
  const { template: requested } = await searchParams;
  const template = CV_TEMPLATES.find(({ id }) => id === requested) || CV_TEMPLATES[0];
  const pdf = "/api/cv/preview?template=" + template.id;
  return (
    <main className="bg-[#f5f7f6] text-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <header>
          <h1 className="text-3xl font-bold tracking-tight">Preview CV templates</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">Compare the five designs using the same fictional teaching application.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href={pdf} download className="rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white">Download {template.title} sample</a>
            <Link href="/cv/build" className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold">Build a CV</Link>
          </div>
        </header>
        <nav aria-label="CV template previews" className="mt-7 flex flex-wrap gap-2">
          {CV_TEMPLATES.map(({ id, title }) => (
            <Link key={id} href={"/cv/preview?template=" + id} aria-current={template.id === id ? "page" : undefined}
              className={`rounded-full border px-4 py-2 text-sm font-semibold ${template.id === id ? "border-emerald-800 bg-emerald-50 text-emerald-950" : "border-slate-300 bg-white text-slate-700 hover:border-emerald-700"}`}>
              {title}
            </Link>
          ))}
        </nav>
        <div className="mt-5 grid gap-6 lg:grid-cols-[19rem_1fr]">
          <div className="space-y-3">
            <h2 className="font-semibold">Sample form answers</h2>
            {demoCvAnswers.map(([label, keys]) => <details key={label} className="rounded-xl border border-slate-200 bg-white p-4">
              <summary className="cursor-pointer font-semibold">{label}</summary>
              <dl className="mt-3 space-y-3 text-sm">{keys.map((key) => {
                const value = demoCvSubmission[key];
                if (!value) return null;
                return <div key={key}><dt className="font-semibold">{demoAnswerLabels[key] || demoAnswerLabels[key.replace(/_\d+$/, "")]}</dt><dd className="break-words text-slate-600">{value === true ? "Yes" : Array.isArray(value) ? value.join(", ") : value}</dd></div>;
              })}</dl>
            </details>)}
          </div>
          <iframe title={template.title + " CV PDF preview"} className="h-[75vh] w-full rounded-xl border border-slate-300 bg-slate-100" src={pdf} />
        </div>
      </div>
    </main>
  );
}
