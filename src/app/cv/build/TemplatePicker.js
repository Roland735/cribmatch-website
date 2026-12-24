import Image from "next/image";
import { CV_TEMPLATES } from "@/lib/cvBuilderConfig";

export default function TemplatePicker({ selected, onSelect }) {
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Choose your CV template</legend>
      <p className="mt-2 text-sm leading-6 text-slate-600">Pick a layout to begin. Each preview uses the same sample CV so you can compare the designs.</p>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 lg:gap-4">
        {CV_TEMPLATES.map(({ id, title, description }) => (
          <div key={id} className="flex min-w-0 flex-col">
            <label className="group flex flex-1 cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-emerald-600 has-checked:border-emerald-700 has-checked:ring-2 has-checked:ring-emerald-700/20 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-emerald-700">
              <input type="radio" name="cv-template" className="sr-only" value={id} checked={selected === id}
                aria-labelledby={`template-${id}-title`} aria-describedby={`template-${id}-description`} onChange={() => onSelect(id)} />
              <div className="relative grid place-items-center border-b border-slate-200 bg-[#e9eeec] p-2.5 sm:p-4">
                <Image src={`/cv-templates/${id}.jpg`} alt="" width={420} height={594}
                  sizes="(min-width: 1024px) 200px, (min-width: 640px) 28vw, 42vw"
                  className="h-auto w-full rounded-[3px] border border-black/10 bg-white shadow-sm" />
              </div>
              <div className="p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span id={`template-${id}-title`} className="font-semibold text-slate-950">{title}</span>
                  <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center rounded-full border border-slate-300 text-xs font-bold text-transparent group-has-checked:border-emerald-700 group-has-checked:bg-emerald-700 group-has-checked:text-white">✓</span>
                </div>
                <p id={`template-${id}-description`} className="mt-1 text-xs leading-5 text-slate-600">{description}</p>
              </div>
            </label>
            <a href={`/api/cv/preview?template=${id}`} target="_blank" rel="noopener noreferrer"
              className="mt-2 self-start rounded-sm text-xs font-semibold text-emerald-800 underline-offset-4 hover:underline">
              Preview PDF <span aria-hidden="true">↗</span><span className="sr-only"> for {title}, opens in a new tab</span>
            </a>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
