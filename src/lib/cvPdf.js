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
  elegant: {
    titleFont: serif, accent: "#713D69", shade: "#F6EAF1", dark: "#3E2641", paper: "#FFFCFE",
    margin: 43, name: 31, heading: 12, body: 10.7, leading: 15, spacing: 13, section: "tab", sidebar: "left",
  },
  classic: {
    titleFont: serif, accent: "#705124", shade: "#E8DBBF", dark: "#26374A", paper: "#FFFCF5",
    margin: 52, name: 33, heading: 14, body: 10.8, leading: 15.5, spacing: 15, section: "rule",
  },
  modern: {
    titleFont: sans, accent: "#1A695C", shade: "#DDF4E9", dark: "#123F39", paper: "#FFFFFF",
    margin: 45, name: 33, heading: 12, body: 10.7, leading: 15, spacing: 14, section: "band",
  },
  compact: {
    titleFont: sans, accent: "#97452F", shade: "#FBE9DF", dark: "#3E302C", paper: "#FFFEFD",
    margin: 43, name: 29, heading: 11.5, body: 10.4, leading: 13.4, spacing: 10, section: "dot",
  },
  stylish: {
    titleFont: serif, accent: "#8C2570", shade: "#F4E4F1", dark: "#3D193B", paper: "#FFFCFE",
    margin: 46, name: 35, heading: 12, body: 10.7, leading: 15, spacing: 14, section: "split", sidebar: "right",
  },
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

const bodyInk = "#283141";
const muted = "#4B5767";
const footerInk = "#526071";

function textStyle(doc, { font = sans, bold = false, size, color = bodyInk }) {
  doc.setFont(font, bold ? "bold" : "normal").setFontSize(size).setTextColor(color);
}

function wrapText(doc, value, width, style) {
  textStyle(doc, style);
  return doc.splitTextToSize(String(value || "").normalize("NFC"), width).filter(Boolean);
}

function drawLines(doc, lines, x, y, style, gap, align = "left") {
  textStyle(doc, style);
  lines.forEach((line, index) => doc.text(line, x, y + style.size + index * gap, { align }));
}

function fill(doc, color, x, y, width, height) {
  doc.setFillColor(color).rect(x, y, width, height, "F");
}

function rule(doc, color, x, y, width, weight = 0.65) {
  doc.setDrawColor(color).setLineWidth(weight).line(x, y, x + width, y);
}

function headingText(doc, data, design, width, colors) {
  const name = { font: design.titleFont, bold: true, size: design.name, color: colors.name };
  const role = { size: design.section === "dot" ? 11.5 : 12, color: colors.role };
  const nameLines = wrapText(doc, data.fullName || "Curriculum vitae", width, name);
  const roleLines = wrapText(doc, data.targetRole, width, role);
  const nameGap = name.size * 1.15;
  const roleGap = 16;
  const roleOffset = nameGap * nameLines.length + (roleLines.length ? 4 : 0);

  return {
    height: roleOffset + roleGap * roleLines.length,
    draw(x, y, align) {
      drawLines(doc, nameLines, x, y, name, nameGap, align);
      drawLines(doc, roleLines, x, y + roleOffset, role, roleGap, align);
    },
  };
}

function contactText(doc, contacts, width, color = muted, stacked = false) {
  const normal = { size: 9.5, color };
  textStyle(doc, normal);
  const lines = [];
  for (const contact of contacts) {
    const candidate = lines.length && !stacked ? lines.at(-1) + "  |  " + contact : "";
    if (candidate && doc.getTextWidth(candidate) <= width) lines[lines.length - 1] = candidate;
    else lines.push(...wrapText(doc, contact, width, normal));
  }
  return { height: lines.length * 14, draw: (x, y, align) => drawLines(doc, lines, x, y, normal, 14, align) };
}

function contactDetails(data) {
  return [
    data.phone, data.email, data.location, data.links,
    data.dateOfBirth && "Date of birth: " + data.dateOfBirth,
    data.idNumber && "ID / passport: " + data.idNumber,
  ].filter(Boolean);
}

function firstPageHeader(doc, data, design, width) {
  const { margin, accent, shade, dark, section, sidebar } = design;
  const area = width - 2 * margin;
  const contact = sidebar ? [] : contactDetails(data);
  const standard = { name: dark, role: accent };

  if (section === "tab") {
    const heading = headingText(doc, data, design, area - 36, standard);
    const blockHeight = 27 + heading.height;
    fill(doc, shade, margin, 37, area, blockHeight);
    fill(doc, accent, margin, 37, 5, blockHeight);
    heading.draw(margin + 18, 37 + (blockHeight - heading.height) / 2 - 2);
    return 37 + blockHeight + 25;
  }

  if (section === "rule") {
    const heading = headingText(doc, data, design, area - 18, standard);
    const details = contactText(doc, contact, area - 18);
    rule(doc, accent, margin, 37, area, 1.3);
    heading.draw(width / 2, 48, "center");
    const afterName = 49 + heading.height;
    details.draw(width / 2, afterName + 3, "center");
    const edge = afterName + details.height + 13;
    rule(doc, shade, margin, edge, area);
    return edge + 22;
  }

  if (section === "band") {
    const heading = headingText(doc, data, design, area, { name: "#FFFFFF", role: "#D1F3E4" });
    const details = contactText(doc, contact, area, "#EDF9F4");
    const afterName = 29 + heading.height + (contact.length ? 9 : 0);
    const height = afterName + details.height + 18;
    fill(doc, dark, 0, 0, width, height);
    fill(doc, "#73C8AA", margin, height - 3, 63, 3);
    heading.draw(margin, 27);
    details.draw(margin, afterName);
    return height + 26;
  }

  if (section === "dot") {
    const heading = headingText(doc, data, design, area, standard);
    const details = contactText(doc, contact, area - 22, dark);
    fill(doc, accent, margin, 36, 42, 3);
    heading.draw(margin, 43);
    const afterName = 48 + heading.height;
    if (contact.length) {
      fill(doc, shade, margin, afterName, area, details.height + 12);
      details.draw(margin + 11, afterName + 5);
    }
    return afterName + (contact.length ? details.height + 27 : 12);
  }

  const heading = headingText(doc, data, design, area - 111, { name: "#FFFFFF", role: "#F1C7EC" });
  const masthead = 38;
  const mastheadHeight = Math.max(104, heading.height + 37);
  const right = width - margin;
  const seam = masthead + mastheadHeight;
  fill(doc, dark, margin, masthead, area, mastheadHeight);
  doc.setFillColor(accent).triangle(right - 79, masthead, right, masthead, right, seam, "F");
  doc.setFillColor("#B462A5").triangle(right - 43, masthead, right, masthead, right, masthead + 58, "F");
  heading.draw(margin + 18, masthead + (mastheadHeight - heading.height) / 2 - 2);
  fill(doc, "#E2AF63", margin, seam - 3, 62, 3);
  return seam + 23;
}

function drawSidebar(doc, data, sections, design, width, top, bottom) {
  if (!design.sidebar) return { sections, width: 0 };

  const sidebarWidth = 155;
  const padding = 13;
  const innerWidth = sidebarWidth - 2 * padding;
  const wanted = new Set(["Skills", "Core expertise", "Languages"]);
  const putAside = new Set();
  const items = [];
  let available = bottom - top - 2 * padding;

  function addGroup(title, values, gapAfter = 0) {
    const content = contactText(doc, values, innerWidth, design.dark, true);
    const height = 20 + content.height + gapAfter;
    if (!content.height || height > available) return false;
    items.push({ title, content, height });
    available -= height;
    return true;
  }

  const contacts = contactDetails(data);
  const contactMoved = addGroup("Contact", contacts, 12);
  for (const [index, row] of sections.entries()) {
    if (row.style !== "heading" || !wanted.has(row.value)) continue;
    const indexes = [];
    for (let next = index + 1; next < sections.length && sections[next].style !== "heading"; next++) indexes.push(next);
    if (addGroup(row.value, indexes.map((next) => sections[next].value), 12)) {
      putAside.add(index);
      indexes.forEach((next) => putAside.add(next));
    }
  }
  const remaining = sections.filter((_, index) => !putAside.has(index));
  if (contacts.length && !contactMoved) remaining.unshift(
    { value: "Contact", style: "heading" },
    ...contacts.map((value) => ({ value, style: "body" })),
  );
  if (!items.length) return { sections: remaining, width: 0 };

  const x = design.sidebar === "left" ? design.margin : width - design.margin - sidebarWidth;
  const innerX = x + padding;
  fill(doc, design.shade, x, top, sidebarWidth, bottom - top);
  if (design.sidebar === "right") fill(doc, design.accent, x, top, sidebarWidth, 2.5);
  let y = top + padding;
  for (const { title, content, height } of items) {
    textStyle(doc, { bold: true, size: 9, color: design.accent });
    doc.text(title.toUpperCase(), innerX, y + 9);
    rule(doc, design.accent, innerX, y + 13, innerWidth, 0.35);
    content.draw(innerX, y + 17);
    y += height;
  }
  return { sections: remaining, width: sidebarWidth + 21 };
}

function drawPage(doc, data, design, width, height, continuation) {
  fill(doc, design.paper, 0, 0, width, height);
  if (!continuation) return firstPageHeader(doc, data, design, width);

  const { margin, accent, dark, titleFont } = design;
  const area = width - 2 * margin;
  fill(doc, accent, margin, 34, 24, 2.5);
  const style = { font: titleFont, bold: true, size: 12, color: dark };
  const name = wrapText(doc, data.fullName || "Curriculum vitae", area, style);
  drawLines(doc, name, margin, 42, style, 15);
  const separator = 47 + 15 * name.length;
  rule(doc, design.shade, margin, separator, area);
  return separator + 13;
}

function layOutRows(doc, sections, design, width) {
  const styles = {
    heading: {
      font: design.section === "rule" ? serif : sans,
      bold: true, size: design.heading, color: design.accent, gap: design.heading + 7,
      before: design.spacing, after: 3,
      indent: design.section === "band" || design.section === "split" ? 9 : design.section === "dot" ? 12 : 0,
    },
    entry: { bold: true, color: design.dark, before: 5 },
    detail: { size: 9.5, color: muted, gap: 13 },
    paragraph: { before: 4 },
    bullet: { indent: 13 },
  };
  return sections.map(({ value, style }) => {
    const settings = { size: design.body, gap: design.leading, before: 0, after: 0, indent: 0, ...styles[style] };
    const heading = style === "heading";
    const title = heading && ["band", "split"].includes(design.section) ? value.toUpperCase() : value;
    const padding = heading && ["band", "split"].includes(design.section) ? 12 : 0;
    return { ...settings, style, lines: wrapText(doc, title, width - settings.indent - padding, settings) };
  }).filter(({ lines }) => lines.length);
}

function drawRowLine(doc, row, line, first, last, x, y, width, design) {
  if (row.style === "heading") {
    if (design.section === "band") fill(doc, design.shade, x, y - 1, width, row.gap - 1);
    if (design.section === "split") {
      fill(doc, design.shade, x, y - 1, width, row.gap - 1);
      fill(doc, design.accent, x, y - 1, 2.5, row.gap - 1);
    }
    if (first && design.section === "dot") {
      doc.setFillColor(design.accent).circle(x + 3.3, y + row.size - 3, 2.2, "F");
    }
    if (last && ["tab", "rule"].includes(design.section)) rule(doc, design.shade, x, y + row.gap - 2, width);
  }
  textStyle(doc, row);
  if (first && row.style === "bullet") {
    doc.setFillColor(design.accent).circle(x + 3, y + row.size - 3, 1.5, "F");
  }
  doc.text(line, x + row.indent, y + row.size);
}

export function buildCvPdf(data) {
  const template = Object.hasOwn(designs, data.template) ? data.template : "elegant";
  const design = designs[template];
  const doc = new jsPDF({ unit: "pt", format: "a4", putOnlyUsedFonts: true, floatPrecision: 3, compress: true });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const bottom = height - 49;
  const columnWidth = width - 2 * design.margin;
  embedCvFonts(doc, design.titleFont);
  doc.setProperties({ title: [data.fullName, data.targetRole].filter(Boolean).join(" - "), creator: "CribMatch" });
  let top = drawPage(doc, data, design, width, height, false);
  const sidebar = drawSidebar(doc, data, cvSections(data, template === "elegant"), design, width, top, bottom);
  const fullRows = layOutRows(doc, sidebar.sections, design, columnWidth);
  const firstWidth = columnWidth - sidebar.width;
  const firstRows = sidebar.width ? layOutRows(doc, sidebar.sections, design, firstWidth) : fullRows;
  const firstX = design.margin + (design.sidebar === "left" ? sidebar.width : 0);
  let firstPage = true;
  let y = top;
  const nextPage = () => {
    doc.addPage();
    firstPage = false;
    top = drawPage(doc, data, design, width, height, true);
    y = top;
  };
  for (let index = 0; index < fullRows.length; index++) {
    const rows = firstPage ? firstRows : fullRows;
    let row = rows[index];
    let keep = Math.min(2, row.lines.length) * row.gap;
    if (["heading", "entry", "detail"].includes(row.style)) {
      keep = row.lines.length * row.gap + row.after;
      for (const next of rows.slice(index + 1)) {
        if (next.style === "heading") break;
        const metadata = next.style === "entry" || next.style === "detail";
        keep += next.before + next.gap * (metadata ? next.lines.length : Math.min(2, next.lines.length));
        if (!metadata) break;
      }
    }
    if (y > top && y + row.before + keep > bottom) {
      nextPage();
      row = fullRows[index];
    }
    if (y > top) y += row.before;
    row.lines.forEach((line, lineIndex) => {
      if (y + row.gap > bottom) nextPage();
      drawRowLine(doc, row, line, lineIndex === 0, lineIndex === row.lines.length - 1,
        firstPage ? firstX : design.margin, y, firstPage ? firstWidth : columnWidth, design);
      y += row.gap;
    });
    y += row.after;
  }

  const count = doc.getNumberOfPages();
  for (let page = 1; page <= count; page++) {
    doc.setPage(page);
    const right = width - design.margin;
    rule(doc, design.shade, design.margin, height - 39, columnWidth);
    if (count > 1) {
      textStyle(doc, { size: 9, color: footerInk });
      doc.text(page + " / " + count, right, height - 27, { align: "right" });
    }
  }
  return Buffer.from(doc.output("arraybuffer"));
}
