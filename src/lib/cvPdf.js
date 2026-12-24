import { readFileSync } from "node:fs";
import { join } from "node:path";
import { jsPDF } from "jspdf";
import { jobParagraphs } from "./cvWriting";
import { getRoleConfig, TASK_LABELS } from "./cvBuilderConfig";

const sans = "Noto Sans";
const serif = "Noto Serif";
const fonts = [
  ["NotoSans-Regular.ttf", sans, "normal"],
  ["NotoSans-Bold.ttf", sans, "bold"],
  ["NotoSerif-Bold.ttf", serif, "bold"],
];
const fontData = new Map();

function embedCvFonts(doc, titleFont) {
  for (const [file, family, weight] of fonts) {
    if (family !== sans && family !== titleFont) continue;
    if (!fontData.has(file)) fontData.set(file, readFileSync(join(process.cwd(), "src/lib/fonts", file), "base64"));
    doc.addFileToVFS(file, fontData.get(file));
    doc.addFont(file, family, weight);
  }
}

const designs = {
  classic: { titleFont: serif, ink: "#28343a", margin: 54, name: 32, heading: 16, body: 11.5, leading: 16, space: 15 },
  modern: { titleFont: sans, ink: "#17554f", margin: 50, name: 29, heading: 13, body: 11.5, leading: 16, space: 17 },
  compact: { titleFont: sans, ink: "#303947", margin: 44, name: 24, heading: 11.5, body: 11, leading: 14, space: 10 },
};

const roleGoals = {
  driver: [
    ["Transport and deliveries", "Seeking work that involves carrying passengers or goods, following assigned routes and completing pickups and drop-offs according to the employer's schedule. The type of vehicle and duties would depend on the position."],
    ["Vehicle care and trip preparation", "The target role may include checking the vehicle before departure, reporting defects through the proper channels and keeping the vehicle ready for the next trip. I am interested in learning the employer's routine for inspections and handovers."],
    ["Routes and records", "Areas to develop include preparing for assigned routes, communicating delays or changes and keeping accurate trip or delivery records. I would aim to confirm instructions before leaving and report any problems that affect the planned journey."],
    ["Customer and team communication", "In a delivery or passenger transport role, I would aim to give clear updates, confirm collection and drop-off information and communicate changes promptly. On arrival, the priority would be to complete the handover using the employer's process."],
  ],
  school_teacher: [
    ["Classroom teaching", "Seeking classroom work that involves preparing lessons, explaining subject content clearly and using activities that help learners practise what they have been taught. The teaching level and subject allocation would depend on the school and the post."],
    ["Assessment and learner support", "Areas of interest include setting and marking work, giving feedback that shows learners how to improve and using classroom assessment to decide what needs to be taught again. I would aim to adapt explanations and activities to the needs of the class."],
    ["School routines and development", "I am interested in contributing to the wider work of a school through accurate class records and activities agreed with the school. I would seek guidance on its curriculum, assessment procedures and expectations for communication with families."],
    ["Working with colleagues", "I would aim to plan alongside colleagues where appropriate, share ideas about teaching materials and take guidance from the department or school leadership. Feedback from colleagues and classroom assessment would help me decide which areas of my practice to develop."],
  ],
};

function cvRole(data) {
  const inferred = /\b(?:driver|driving|chauffeur)\b/i.test(data.targetRole) ? "driver"
    : /\b(?:teacher|teaching|educator)\b/i.test(data.targetRole) ? "school_teacher" : "other";
  return getRoleConfig(data.targetRoleId && data.targetRoleId !== "other" ? data.targetRoleId : inferred);
}

function requestedRoleFocus(data) {
  const role = cvRole(data);
  if (Object.hasOwn(roleGoals, role.id)) return roleGoals[role.id];
  const activities = role.id === "other" ? "" : role.tasks.slice(0, 4).map((id) => TASK_LABELS[id].toLowerCase()).join(", ");
  return [
    ["Work sought", activities
      ? `Seeking an opportunity to take on duties such as ${activities}, as appropriate to the position. I would aim to learn how the employer organises these tasks and what standards are expected for completed work.`
      : `Seeking work in ${data.targetRole}. My aim is to build experience with the core duties of the position, learn the organisation's processes and take on further responsibilities as I become familiar with the work.`],
    ["Day-to-day priorities", "I would aim to understand the work required, confirm instructions where needed and keep the people I work with informed of progress or delays. During induction I would pay particular attention to how work is checked, recorded and handed over."],
    ["Development goals", "My goal is to develop the practical skills required by the role through training, regular practice and feedback. I would use that feedback to identify where I need more guidance and improve how I carry out the duties assigned to me."],
  ];
}

function cvSections(data, prose) {
  const text = (value, style = "body") => ({ value, style });
  const entries = (value) => String(value || "").split(/\n\s*\n/).filter(Boolean).flatMap((entry) => {
    const [first, ...rest] = entry.split("\n");
    return rest.length ? [text(first, "entry"), text(rest.join("\n"))] : [text(first)];
  });
  const jobs = (data.jobs || []).flatMap((job) => [
    text(job.heading, "entry"), text(job.dates, "detail"), text(job.classes && `Subjects and classes: ${job.classes}`),
    ...(prose
      ? [...jobParagraphs(job.duties || [], job.manualResult ? "" : job.result).map((paragraph) => text(paragraph, "paragraph")),
        text(job.manualResult ? job.result : "")]
      : [...(job.duties || []).map((duty) => text(duty, "bullet")), text(job.result, "bullet")]),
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
  const contentRows = [...new Set([...(data.sectionOrder || []), ...Object.keys(sections)])].flatMap((key) => {
    if (!Object.hasOwn(sections, key)) return [];
    const [label, ...rows] = sections[key];
    const content = rows.filter((row) => row.value?.trim());
    return content.length ? [text(label, "heading"), ...content] : [];
  });
  // Use the spare room on a short CV for the work sought, rather than making
  // role expectations look like work history or confirmed abilities.
  const existingWords = contentRows.filter((row) => row.style !== "heading")
    .reduce((count, row) => count + row.value.trim().split(/\s+/).length, 0);
  if (data.targetRole && existingWords < 155) {
    const goals = requestedRoleFocus(data).slice(0, existingWords < 65 ? 4 : existingWords < 100 ? 3 : 2);
    contentRows.push(text("Role focus", "heading"), ...goals.flatMap(([title, paragraph]) => [
      text(title, "entry"), text(paragraph, "paragraph"),
    ]));
  }
  return contentRows;
}

export function buildCvPdf(data) {
  const elegant = !Object.hasOwn(designs, data.template);
  const template = elegant ? "modern" : data.template;
  const design = designs[template];
  const doc = new jsPDF({ unit: "pt", format: "a4", putOnlyUsedFonts: true, floatPrecision: 3 });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const bottom = height - 50;
  const { margin, titleFont, ink, leading } = design;
  embedCvFonts(doc, titleFont);
  doc.setProperties({ title: [data.fullName, data.targetRole].filter(Boolean).join(" - "), creator: "CribMatch" });
  const sections = cvSections(data, elegant);
  if (elegant) return buildElegantPdf(doc, data, sections);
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
    const settings = { size: design.body, gap: leading + (sparse ? 2 : 0), font: sans, color: "#222a30", ...styles[style] };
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
    doc.setFont(sans, "normal").setFontSize(9).setTextColor("#45515a");
    doc.text(`${page} / ${count}`, width - margin, height - 28, { align: "right" });
  }
  return Buffer.from(doc.output("arraybuffer"));
}


// The reference design uses two separate columns. Each column paginates
// independently so a long profile or experience section never clips the other.
function buildElegantPdf(doc, data, sections) {
  const margin = 40;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const right = pageWidth - margin;
  const bottom = pageHeight - 48;
  const column = 144;
  const gutter = 55;
  const rule = (x, y, width) => doc.setDrawColor("#aaa9a7").setLineWidth(0.55).line(x, y, x + width, y);
  const marker = (label, x, y) => {
    doc.setDrawColor("#515151").setFillColor("#515151").setLineWidth(0.65).circle(x, y, 8, "S");
    if (label === "About me" || label === "References") {
      doc.circle(x, y - 2.35, 1.85, "F");
      doc.ellipse(x, y + 2.1, 3.55, 1.9, "F");
    } else if (label === "Education" || label === "Certifications and training") {
      doc.lines([[5, 2.6], [-5, 2.6], [-5, -2.6], [5, -2.6]], x, y - 3.6, [1, 1], "F", true);
      doc.line(x - 2.8, y + 1.35, x - 2.8, y + 3.8).line(x - 2.8, y + 3.8, x + 2.8, y + 3.8);
    } else if (label === "Contact") {
      doc.roundedRect(x - 2.5, y - 4, 5, 8, 0.8, 0.8, "S").line(x - 1, y + 2.3, x + 1, y + 2.3);
    } else if (label === "Experience" || label === "Practical experience") {
      doc.rect(x - 1.8, y - 4, 3.6, 2.5, "S").roundedRect(x - 4.7, y - 2.4, 9.4, 6.3, 0.8, 0.8, "F");
    } else {
      doc.line(x - 3.5, y - 2.6, x + 3.5, y - 2.6).line(x - 3.5, y, x + 3.5, y).line(x - 3.5, y + 2.6, x + 2, y + 2.6);
    }
  };
  const left = [], main = [];
  const shortCv = sections.some((row) => row.style === "heading" && row.value === "Role focus");
  const sidebar = {
    "Professional profile": "About me", Skills: "Skills", "Core expertise": "Core expertise", Languages: "Languages", "Work settings": "Work settings", "Learning priorities": "Learning priorities",
  };
  if (shortCv) {
    if (!data.profile) sections.unshift(
      { value: "Professional profile", style: "heading" },
      { value: `Applicant seeking work as ${data.targetRole}. Interested in learning the employer's expectations for the role and developing the practical skills needed to take on its day-to-day duties.`, style: "body" },
    );
    const role = cvRole(data);
    const settings = {
      driver: "Roles of interest include local deliveries, scheduled collections and transport support. Vehicle category and route assignments would depend on the employer and the requirements of the post.",
      school_teacher: "Roles of interest include school classroom teaching, supervised placements and learner support. The subject and grade level would depend on the vacancy.",
    }[role.id] || "Open to roles where expectations are clearly set and new responsibilities can be developed through induction, practical work and feedback.";
    const learning = {
      driver: "Areas to develop include route planning, vehicle handover procedures and the correct paperwork for each job. Any training or checks required would depend on the vehicle and assignment.",
      school_teacher: "Areas to develop include lesson planning, assessment and adapting classroom activities for different learning needs, following the school's curriculum and guidance.",
    }[role.id] || "Areas to develop include the tools, procedures and service standards used in this role. Priorities would be set during induction based on the work assigned.";
    sections.push({ value: "Work settings", style: "heading" }, { value: settings, style: "body" },
      { value: "Learning priorities", style: "heading" }, { value: learning, style: "body" });
  }
  let target = main;
  for (const row of sections) {
    if (row.style === "heading") {
      target = Object.hasOwn(sidebar, row.value) ? left : main;
      target.push({ ...row, value: sidebar[row.value] || row.value });
    } else target.push(row);
  }
  const contact = [
    data.location, data.phone, data.email, data.links,
    data.dateOfBirth && "Date of birth: " + data.dateOfBirth, data.idNumber && "ID / passport: " + data.idNumber,
  ].filter(Boolean);
  if (contact.length) {
    const insertAt = left[0]?.value === "About me" ? 2 : 0;
    left.splice(insertAt, 0, { style: "heading", value: "Contact" }, ...contact.map((value) => ({ style: "body", value })));
  }
  const header = (continued) => {
    doc.setFillColor("#f5f5f4").rect(0, 0, pageWidth, pageHeight, "F");
    let y = continued ? 31 : 43;
    const size = continued ? 16 : 31;
    doc.setFont(sans, "bold").setFontSize(size).setTextColor("#161616");
    const name = (data.fullName || "Curriculum vitae").toUpperCase();
    const wrapped = doc.splitTextToSize(name, right - margin);
    for (const line of wrapped) {
      doc.text(line, margin, y += size);
      y += continued ? 2 : 7;
    }
    rule(margin, y += 6, right - margin);
    doc.setFont(sans, "normal").setFontSize(11).setTextColor("#272727");
    for (const line of doc.splitTextToSize((data.targetRole || "").toUpperCase(), (right - margin) * 0.88)) {
      doc.text(line, margin, y += 16);
    }
    rule(margin, y += 11, right - margin);
    return y + 14;
  };
  const pageStarts = [header(false)];
  const wrap = (rows, width) => rows.map(({ value, style }) => {
    const heading = style === "heading", bullet = style === "bullet";
    const bold = heading || style === "entry";
    const size = heading ? 12 : style === "detail" ? 10 : 11;
    doc.setFont(sans, bold ? "bold" : "normal").setFontSize(size);
    return {
      value, style, heading, bullet, bold, size, gap: heading ? 21 : shortCv ? 16 : 14.5,
      space: heading ? 15 : style === "entry" || style === "paragraph" ? 6 : 1,
      lines: doc.splitTextToSize(heading ? value.toUpperCase() : value, width - (heading ? 23 : bullet ? 10 : 0)),
    };
  });
  const columns = [
    { x: margin, width: column, rows: left },
    { x: margin + column + gutter, width: right - margin - column - gutter, rows: main },
  ];
  for (const { x, width, rows } of columns) {
    let y = pageStarts[0], page = 1;
    doc.setPage(page);
    const nextPage = () => {
      page++;
      if (page > doc.getNumberOfPages()) { doc.addPage(); pageStarts.push(header(true)); }
      else doc.setPage(page);
      y = pageStarts[page - 1];
    };
    const wrapped = wrap(rows, width);
    if (shortCv && x !== margin) {
      const heightOf = (items) => items.reduce((sum, row) => sum + row.space + row.lines.length * row.gap, 0);
      const induction = wrap([
        { value: "Starting in the role", style: "entry" },
        { value: "In the first weeks I would aim to understand the work schedule, learn whom to contact for guidance and become familiar with the way the organisation records completed work. I would ask for feedback on early assignments before taking on more responsibility.", style: "paragraph" },
      ], width);
      if (heightOf(wrapped) + heightOf(induction) < bottom - y - 12) wrapped.push(...induction);
    }
    // On a short page distribute spare room at section boundaries rather
    // than increasing font size or inserting extra blank rows.
    if (shortCv) {
      const used = wrapped.reduce((sum, row) => sum + row.space + row.lines.length * row.gap, 0);
      const headings = wrapped.filter((row) => row.heading);
      const increase = Math.max(0, Math.min(x === margin ? 20 : 16, (bottom - y - used - 14) / Math.max(1, headings.length)));
      for (const row of headings.slice(1)) row.space += increase;
    }
    for (const [i, row] of wrapped.entries()) {
      const next = wrapped[i + 1];
      const keep = (row.heading || row.style === "entry") && next && !next.heading ? next.space + next.gap : 0;
      if (y + row.space + Math.min(2, row.lines.length) * row.gap + keep > bottom) nextPage();
      y += row.space;
      for (const [lineIndex, line] of row.lines.entries()) {
        if (y + row.gap > bottom) nextPage();
        doc.setFont(sans, row.bold ? "bold" : "normal").setFontSize(row.size).setTextColor(row.heading ? "#252525" : "#383838");
        if (row.heading && !lineIndex) marker(row.value, x + 8, y + row.size - 3.5);
        if (row.bullet && lineIndex === 0) doc.text("-", x, y + row.size, { charSpace: 0 });
        doc.text(line, x + (row.heading ? 23 : row.bullet ? 10 : 0), y + row.size, { charSpace: 0 });
        if (row.heading && lineIndex === row.lines.length - 1) rule(x, y + row.size + 5, width);
        y += row.gap;
      }
    }
  }
  const pageCount = doc.getNumberOfPages();
  if (pageCount > 1) for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page).setFont(sans, "normal").setFontSize(9).setTextColor("#505050");
    doc.text(page + " / " + pageCount, right, bottom + 20, { align: "right" });
  }
  return Buffer.from(doc.output("arraybuffer"));
}

