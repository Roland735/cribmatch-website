import { jsPDF } from "jspdf";

const designs = {
  classic: { titleFont: "times", ink: "#28343a", margin: 54, name: 32, heading: 16, body: 11, leading: 15, space: 15 },
  modern: { titleFont: "helvetica", ink: "#17554f", margin: 50, name: 29, heading: 12, body: 11, leading: 16, space: 17 },
  compact: { titleFont: "helvetica", ink: "#303947", margin: 44, name: 23, heading: 11, body: 10.5, leading: 13.5, space: 10 },
};

function cvSections(data) {
  const text = (value, style = "body") => ({ value, style });
  const entries = (value) => String(value || "").split(/\n\s*\n/).filter(Boolean).flatMap((entry) => {
    const [first, ...rest] = entry.split("\n");
    return rest.length ? [text(first, "entry"), text(rest.join("\n"))] : [text(first)];
  });
  const jobs = (data.jobs || []).flatMap((job) => [
    text(job.heading, "entry"), text(job.dates, "detail"), text(job.classes && `Subjects and classes: ${job.classes}`),
    ...(job.duties || []).map((duty) => text(duty, "bullet")), text(job.result, "bullet"),
  ]);
  const sections = {
    profile: ["Professional profile", text(data.profile)],
    objective: ["Career objective", text(data.objective)],
    experience: ["Experience", ...(jobs.length ? jobs : [text(data.experience), text(data.achievements)])],
    education: ["Education", ...entries(data.education), text(data.coursework && `Coursework: ${data.coursework}`)],
    practical: ["Practical experience", text(data.practicalActivity), text(data.practicalSkills)],
    expertise: ["Core expertise", text(data.expertise)],
    skills: ["Skills", text(data.skills), text(data.technologies && `Tools and technologies: ${data.technologies}`), text(data.qualities && `Personal qualities: ${data.qualities}`)],
    projects: ["Projects", ...entries(data.projects)],
    certifications: ["Certifications and training", text(data.certifications)],
    volunteering: ["Volunteering", text(data.volunteering)],
    awards: ["Awards", text(data.awards)],
    languages: ["Languages", text(data.languages)],
    availability: ["Availability", text(data.field && `Application field: ${data.field}`), text(data.availability)],
    references: ["References", text(data.references)],
  };
  return [...new Set([...(data.sectionOrder || []), ...Object.keys(sections)])].flatMap((key) => {
    if (!Object.hasOwn(sections, key)) return [];
    const [label, ...rows] = sections[key];
    const content = rows.filter((row) => row.value?.trim());
    return content.length ? [text(label, "heading"), ...content] : [];
  });
}

export function buildCvPdf(data) {
  const template = Object.hasOwn(designs, data.template) ? data.template : "classic";
  const design = designs[template];
  const doc = new jsPDF({ unit: "pt", format: "a4", putOnlyUsedFonts: true, floatPrecision: 3 });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const bottom = height - 50;
  const { margin, titleFont, ink, leading } = design;
  doc.setProperties({ title: [data.fullName, data.targetRole].filter(Boolean).join(" - "), creator: "CribMatch" });
  const sections = cvSections(data);
  const sparse = sections.length < 13 && sections.reduce((n, r) => n + r.value.length, 0) < 750 && template !== "compact";
  const rows = [
    { value: data.fullName, style: "name" }, { value: data.targetRole, style: "role" },
    { value: [data.phone, data.email, data.location].filter(Boolean).join("  |  "), style: "contact" },
    { value: data.links, style: "contact" },
    { value: [data.dateOfBirth && `Date of birth: ${data.dateOfBirth}`, data.idNumber && `ID / passport: ${data.idNumber}`].filter(Boolean).join("  |  "), style: "contact" },
    ...sections,
  ];
  const styles = {
    name: { font: titleFont, bold: true, size: design.name, gap: design.name * 1.16 },
    role: { size: 14, color: ink, gap: 21 },
    contact: { size: 10, gap: 14, color: "#42505a" },
    heading: { font: titleFont, size: design.heading, bold: true, color: ink, before: design.space + (sparse ? 8 : 0), gap: design.heading + 7 },
    entry: { bold: true, before: 4 },
    detail: { size: 10, color: "#45515a", gap: 14 },
    bullet: { indent: 12 },
    body: {},
  };
  const layout = rows.filter((row) => row.value).map(({ value, style }) => {
    const settings = { size: design.body, gap: leading + (sparse ? 2 : 0), font: "helvetica", color: "#222a30", ...styles[style] };
    doc.setFont(settings.font, settings.bold ? "bold" : "normal");
    doc.setFontSize(settings.size);
    const str = template === "modern" && style === "heading" ? value.toUpperCase() : value;
    return { style, ...settings, lines: doc.splitTextToSize(str, width - 2 * margin - (settings.indent || 0)) };
  });
  let y = margin;
  const pageBreak = () => { doc.addPage(); y = margin; };
  for (const [index, row] of layout.entries()) {
    // Reserve space for a heading, its entry/date lines and the first line of content.
    let keep = Math.min(2, row.lines.length) * row.gap;
    if (["heading", "entry", "detail"].includes(row.style)) {
      keep = row.lines.length * row.gap;
      for (const next of layout.slice(index + 1)) {
        if (next.style === "heading") break;
        const metadata = next.style === "entry" || next.style === "detail";
        keep += (next.before || 0) + next.gap * (metadata ? next.lines.length : 1);
        if (!metadata) break;
      }
    }
    if (y > margin && y + (row.before || 0) + keep > bottom) pageBreak();
    if (y > margin) y += row.before || 0;
    doc.setFont(row.font, row.bold ? "bold" : "normal");
    doc.setFontSize(row.size);
    doc.setTextColor(row.color);
    row.lines.forEach((line, i) => {
      if (y + row.gap > bottom) pageBreak();
      const baseline = y + row.size;
      if (row.style === "bullet" && !i) doc.text("-", margin, baseline);
      doc.text(line, margin + (row.indent || 0), baseline);
      y += row.gap;
    });
  }
  const count = doc.getNumberOfPages();
  if (count > 1) for (let page = 1; page <= count; page++) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor("#45515a");
    doc.text(`${page} / ${count}`, width - margin, height - 28, { align: "right" });
  }
  return Buffer.from(doc.output("arraybuffer"));
}

