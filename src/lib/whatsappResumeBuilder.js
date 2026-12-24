import crypto from "crypto";
import clientPromise from "@/lib/mongodb";
import { candidateFactsFromFlowPayload, candidateFactsToPdfData, editCvActivity, generatedWording, writeCvParagraph, normalizeCandidatePhone, writeCandidateCv } from "@/lib/cvWriting";

import { buildCvPdf } from "@/lib/cvPdf";
import CV_FLOW_V4_JSON from "../../cribmatch-full-cv-builder-v4.flow.json";
import { getCvPriceCents } from "@/lib/cvPricing";
import { cvPdfBytes } from "@/lib/cvVersionAccess";
import { cvBaseUrl, cvCheckoutPath, cvPaymentUnlocks, refreshCvPayment, startCvPayment } from "@/lib/cvPayments";
import { DAY_MS, HISTORY_DAYS, WHATSAPP_HISTORY, eraseWhatsAppHistory, inboundHistory, recordOutbound, recordSubmission } from "@/lib/cvWhatsAppHistory";
export { buildCvPdf };

const GRAPH_VERSION = "v24.0";
const MAX_ANSWER_LENGTH = 1800;
const FLOW_NAME = "CribMatch Full CV Builder";
const EXPANDED_FLOW_NAME = FLOW_NAME + " V3";
const TEMPLATE_FLOW_NAME = FLOW_NAME + " V4";
let cachedFlow = null;
const CV_SECTIONS = [
  {
    id: "CONTACT",
    title: "Contact details",
    fields: [
      { name: "fullName", label: "Full name", required: true, maxChars: 80 },
      { name: "targetRole", label: "Target job title", required: true, maxChars: 80 },
      { name: "email", label: "Email address", inputType: "email", maxChars: 100 },
      { name: "phone", label: "Phone number", inputType: "phone", maxChars: 32 },
      { name: "dateOfBirth", label: "Date of birth", type: "DatePicker", helperText: "Only include this if relevant to your CV." },
      { name: "idNumber", label: "National ID or passport", maxChars: 40, helperText: "Only enter this if you want it shown on your CV." },
      { name: "location", label: "Town or city", maxChars: 80 },
      { name: "links", label: "LinkedIn or website", maxChars: 180 },
    ],
  },
  {
    id: "PROFILE",
    title: "Profile and focus",
    fields: [
      { name: "profile", label: "Professional profile", type: "TextArea", required: true, maxLength: 600, helperText: "Summarise your experience and strengths." },
      { name: "objective", label: "Career objective", type: "TextArea", maxLength: 300, helperText: "Optional: the roles or goals you are targeting." },
      { type: "RepeatableGroup", name: "expertise", addLabel: "area of expertise", maxEntries: 4, entries: [
        [{ name: "expertise", label: "Area of expertise", maxLength: 120, helperText: "Enter one area at a time." }],
      ] },
    ],
  },
  {
    id: "EXPERIENCE",
    title: "Work experience",
    fields: [
      { type: "RepeatableGroup", name: "experience", addLabel: "role", maxEntries: 3, entries: [
        [
          { name: "experience", label: "Role title, employer, and dates", maxLength: 400, helperText: "Start with your most recent role." },
          { name: "achievements", label: "Duties and results", maxLength: 400, helperText: "Add key duties, achievements, and measurable results." },
        ],
      ] },
    ],
  },
  {
    id: "EDUCATION",
    title: "Education",
    fields: [
      { type: "RepeatableGroup", name: "education", addLabel: "education entry", maxEntries: 3, entries: [
        [{ name: "education", label: "Qualification, institution, dates, subjects, and results", maxLength: 400 }],
      ] },
      { type: "RepeatableGroup", name: "certifications", addLabel: "certificate", maxEntries: 3, entries: [
        [{ name: "certifications", label: "Certificate, training, or professional membership", maxLength: 300 }],
      ] },
    ],
  },
  {
    id: "SKILLS",
    title: "Skills and tools",
    fields: [
      { type: "RepeatableGroup", name: "skills", addLabel: "skill", maxEntries: 3, entries: [
        [{ name: "skills", label: "Skill", maxLength: 120, helperText: "Enter one skill at a time." }],
      ] },
      { type: "RepeatableGroup", name: "technologies", addLabel: "tool or technology", maxEntries: 2, entries: [
        [{ name: "technologies", label: "Tool or technology", maxLength: 120, helperText: "Enter one tool, platform, or method at a time." }],
      ] },
      { type: "RepeatableGroup", name: "languages", addLabel: "language", maxEntries: 3, entries: [
        [{ name: "languages", label: "Language and proficiency", maxLength: 120, helperText: "Enter one language and proficiency at a time." }],
      ] },
    ],
  },
  {
    id: "PROJECTS",
    title: "Projects",
    fields: [
      { type: "RepeatableGroup", name: "projects", addLabel: "project", maxEntries: 3, entries: [
        [{ name: "projects", label: "Project name, purpose, contribution, and technologies", maxLength: 350, helperText: "Add one project at a time." }],
      ] },
    ],
  },
  {
    id: "EXTRA",
    title: "Additional details",
    terminal: true,
    fields: [
      { type: "RepeatableGroup", name: "awards", addLabel: "award or honour", maxEntries: 3, entries: [
        [{ name: "awards", label: "Award, publication, or recognition", maxLength: 250 }],
      ] },
      { type: "RepeatableGroup", name: "volunteering", addLabel: "community role", maxEntries: 2, entries: [
        [{ name: "volunteering", label: "Volunteering or community role", maxLength: 250 }],
      ] },
      { type: "RepeatableGroup", name: "references", addLabel: "reference", maxEntries: 3, entries: [
        [{ name: "references", label: "Reference name and contact details", maxLength: 250, helperText: "You can also enter 'Available on request'." }],
      ] },
    ],
  },
];

function makeFlowInput(field) {
  if (field.type === "DatePicker") {
    return {
      type: "DatePicker",
      name: field.name,
      label: field.label,
      ...(field.required ? { required: true } : {}),
      ...(field.helperText ? { "helper-text": field.helperText } : {}),
    };
  }
  if (field.type === "TextArea") {
    return {
      type: "TextArea",
      name: field.name,
      label: field.label,
      ...(field.required ? { required: true } : {}),
      "max-length": field.maxLength || 600,
      ...(field.helperText ? { "helper-text": field.helperText } : {}),
    };
  }
  return {
    type: "TextInput",
    name: field.name,
    label: field.label,
    ...(field.required ? { required: true } : {}),
    ...(field.inputType ? { "input-type": field.inputType } : {}),
    "max-chars": field.maxChars || 80,
    ...(field.helperText ? { "helper-text": field.helperText } : {}),
  };
}

function repeatableEntries(field) {
  return Array.from({ length: field.maxEntries }, () => field.entries[0]);
}

function flowDataModel(fields) {
  return Object.fromEntries(fields.flatMap((field) => (
    field.type === "RepeatableGroup"
      ? [
          ...repeatableEntries(field).flatMap((entry, index) => entry.map((item) => [`${item.name}_${index + 1}`, { type: "string", __example__: "Example" }])),
          ...repeatableEntries(field).slice(1).map((_, index) => [`add_${field.name}_${index + 2}`, { type: "boolean", __example__: false }]),
        ]
      : [[field.name, { type: field.type === "OptIn" ? "boolean" : "string", __example__: field.type === "OptIn" ? false : "Example" }]]
  )));
}

function makeRepeatableGroup(field) {
  const entries = repeatableEntries(field);
  const makeEntry = (index) => {
    const entry = entries[index];
    const children = entry.map((item) => makeFlowInput({ ...item, name: `${item.name}_${index + 1}`, type: "TextArea" }));
    if (index < entries.length - 1) {
      const nextIndex = index + 1;
      const addField = `add_${field.name}_${nextIndex + 1}`;
      children.push({ type: "OptIn", name: addField, label: `＋ Add another ${field.addLabel}` });
      children.push({
        type: "If",
        condition: `\${form.${addField}} == true`,
        then: makeEntry(nextIndex),
      });
    }
    return children;
  };
  return makeEntry(0);
}

function sectionFields(fields) {
  return fields.flatMap((field) => (
    field.type === "RepeatableGroup"
      ? repeatableEntries(field).flatMap((entry, index) => entry.map((item) => ({ ...item, name: `${item.name}_${index + 1}`, type: "TextArea" })))
        .concat(repeatableEntries(field).slice(1).map((_, index) => ({ name: `add_${field.name}_${index + 2}`, type: "OptIn" })))
      : [field]
  ));
}

function makeFlowScreen(section, index) {
  const previousFields = CV_SECTIONS.slice(0, index).flatMap((item) => sectionFields(item.fields));
  const currentFields = sectionFields(section.fields);
  const allAvailableFields = [...previousFields, ...currentFields];
  const nextSection = CV_SECTIONS[index + 1];
  const payload = Object.fromEntries(allAvailableFields.map((field) => [
    field.name,
    previousFields.includes(field) ? `\${data.${field.name}}` : `\${form.${field.name}}`,
  ]));
  const action = section.terminal
    ? { name: "complete", payload }
    : { name: "navigate", next: { type: "screen", name: nextSection.id }, payload };

  return {
    id: section.id,
    title: section.title,
    ...(section.terminal ? { terminal: true, success: true } : {}),
    data: flowDataModel(previousFields),
    layout: {
      type: "SingleColumnLayout",
      children: [{
        type: "Form",
        name: `${section.id.toLowerCase()}_form`,
        children: [
          { type: "TextSubheading", text: section.title },
          ...section.fields.flatMap((field) => field.type === "RepeatableGroup" ? makeRepeatableGroup(field) : [makeFlowInput(field)]),
          { type: "Footer", label: section.terminal ? "Create my CV" : "Continue", "on-click-action": action },
        ],
      }],
    },
  };
}

const FLOW_JSON = {
  version: "7.3",
  routing_model: Object.fromEntries(CV_SECTIONS.map((section, index) => [
    section.id,
    section.terminal ? [] : [CV_SECTIONS[index + 1].id],
  ])),
  screens: CV_SECTIONS.map(makeFlowScreen),
};

function digitsOnly(value) {
  return String(value || "").replace(/\D/g, "");
}

function matchesWebhookSignature(rawBody, signature, secret) {
  if (!secret || !signature?.startsWith("sha256=")) return false;
  const expected = `sha256=${crypto.createHmac("sha256", secret).update(rawBody).digest("hex")}`;
  const suppliedBytes = Buffer.from(signature);
  const expectedBytes = Buffer.from(expected);
  return suppliedBytes.length === expectedBytes.length && crypto.timingSafeEqual(suppliedBytes, expectedBytes);
}

export function isVerifiedWhatsAppWebhook(rawBody, signature) {
  const appSecret = process.env.WHATSAPP_APP_SECRET || process.env.META_APP_SECRET;
  return matchesWebhookSignature(rawBody, signature, appSecret);
}

export function hasIncomingWhatsAppMessages(payload) {
  return getIncomingMessages(payload).length > 0;
}

function getDatabase() {
  return clientPromise.then((client) => client.db());
}

async function graphRequest(path, init) {
  const token = process.env.WHATSAPP_API_TOKEN;
  if (!token) throw new Error("WHATSAPP_API_TOKEN is not configured");
  const response = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...init?.headers },
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result?.error) {
    throw new Error(result?.error?.message || `WhatsApp API returned ${response.status}`);
  }
  return result;
}

async function sendMessage(db, to, content, { freeVersionId, record = true } = {}) {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || process.env.WHATSAPP_PHONE_ID;
  if (!phoneNumberId) throw new Error("WHATSAPP_PHONE_NUMBER_ID is not configured");
  const result = await graphRequest(`${phoneNumberId}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to, ...content }),
  });
  if (record) {
    await recordOutbound(db, to, content, result.messages?.[0]?.id, freeVersionId).catch(() => {
      console.error("[cribmatch-cv-whatsapp] Could not record outbound message");
    });
  }
  return result;
}

function sendText(db, to, body, options) {
  return sendMessage(db, to, { type: "text", text: { preview_url: false, body } }, options);
}

function sendActionButtons(db, to, body, buttons) {
  return sendMessage(db, to, {
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: body },
      action: { buttons: buttons.map(({ id, title }) => ({ type: "reply", reply: { id, title } })) },
    },
  });
}

function sendCvNextActions(db, to) {
  return sendActionButtons(db, to, "What would you like to do next?", [
    { id: "START", title: "Make another CV" },
    { id: "DELETE", title: "Delete my data" },
  ]);
}

async function getOrCreateFlow() {
  const templateFlowId = String(process.env.WHATSAPP_CV_FLOW_V4_ID || "").trim();
  if (templateFlowId) return { id: templateFlowId, screen: "TEMPLATE" };
  const expandedId = String(process.env.WHATSAPP_CV_FLOW_V3_ID || "").trim();
  if (cachedFlow) return cachedFlow;
  const legacyId = String(process.env.WHATSAPP_CV_FLOW_ID || "").trim();
  const wabaId = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID;
  if (!wabaId) {
    if (expandedId || legacyId) return { id: expandedId || legacyId, screen: "GOAL" };
    throw new Error("WHATSAPP_BUSINESS_ACCOUNT_ID is not configured");
  }

  let published = [];
  try {
    const query = new URLSearchParams({ fields: "id,name,status", limit: "100" });
    const existing = await graphRequest(`${wabaId}/flows?${query.toString()}`, { method: "GET" });
    published = (existing.data || []).filter((flow) => flow.status === "PUBLISHED");
    const withTemplates = published.find((flow) => flow.name === TEMPLATE_FLOW_NAME);
    cachedFlow = { id: String(withTemplates?.id || await publishCvFlow(wabaId, TEMPLATE_FLOW_NAME, CV_FLOW_V4_JSON)), screen: "TEMPLATE" };
    return cachedFlow;
  } catch {
    console.error("[cribmatch-cv-whatsapp] Could not publish CV flow with template selection");
    const expanded = expandedId || published.find((flow) => flow.name === EXPANDED_FLOW_NAME)?.id;
    if (expanded) return { id: String(expanded), screen: "GOAL" };
    if (legacyId) return { id: legacyId, screen: "GOAL" };
    const legacy = published.find((flow) => flow.name === FLOW_NAME);
    return { id: String(legacy?.id || await publishCvFlow(wabaId, FLOW_NAME, FLOW_JSON)), screen: "CONTACT" };
  }
}

async function publishCvFlow(wabaId, name, json) {
  const form = new FormData();
  form.append("name", name);
  form.append("categories", JSON.stringify(["OTHER"]));
  form.append("flow_json", JSON.stringify(json));
  form.append("publish", "true");
  const created = await graphRequest(`${wabaId}/flows`, { method: "POST", body: form });
  if (!created.id || created.validation_errors?.length) throw new Error("Meta did not publish the WhatsApp Flow");
  return String(created.id);
}

async function sendCvFlow(db, to) {
  const { id, screen } = await getOrCreateFlow();
  return sendMessage(db, to, {
    type: "interactive",
    interactive: {
      type: "flow",
      body: { text: screen === "TEMPLATE"
        ? "Choose your CV template, then add your details. You’ll see any charge before checkout."
        : "Complete the form to create your CV. You’ll see any charge before checkout." },
      action: { name: "flow", parameters: { flow_message_version: "3", flow_id: id, flow_cta: "Build my CV", flow_action: "navigate", flow_action_payload: { screen } } },
    },
  });
}

async function sendPdf(db, to, pdfBytes, filename, caption, freeVersionId) {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || process.env.WHATSAPP_PHONE_ID;
  if (!phoneNumberId) throw new Error("WHATSAPP_PHONE_NUMBER_ID is not configured");
  const form = new FormData();
  form.append("messaging_product", "whatsapp");
  form.append("type", "application/pdf");
  form.append("file", new Blob([pdfBytes], { type: "application/pdf" }), filename);
  const media = await graphRequest(`${phoneNumberId}/media`, { method: "POST", body: form });
  return sendMessage(db, to, {
    type: "document",
    document: { id: media.id, filename, caption },
  }, { freeVersionId });
}

function getIncomingMessages(payload) {
  const messages = [];
  for (const entry of payload?.entry || []) {
    for (const change of entry?.changes || []) {
      const value = change?.value || {};
      for (const message of value.messages || []) {
        const flowReply = message?.interactive?.nfm_reply?.response_json;
        const text = message?.text?.body || message?.button?.text || message?.interactive?.button_reply?.id || message?.interactive?.button_reply?.title || message?.interactive?.list_reply?.id || message?.interactive?.list_reply?.title || "";
        const from = digitsOnly(message?.from);
        const kind = flowReply ? "form response" : message?.type || "text";
        const displayText = message?.interactive?.button_reply?.title || message?.interactive?.list_reply?.title || message?.[kind]?.caption || message?.reaction?.emoji || text;
        const contactName = value.contacts?.find((contact) => digitsOnly(contact.wa_id) === from)?.profile?.name;
        messages.push({
          id: String(message?.id || ""), from, text: String(text).trim(), flowReply, displayText, kind, contactName,
          filename: message?.document?.filename, timestamp: message?.timestamp,
        });
      }
    }
  }
  return messages.filter((message) => message.id && message.from);
}

function safeText(value) {
  return String(value || "").trim().slice(0, MAX_ANSWER_LENGTH);
}

function safeFlowDate(value) {
  const raw = safeText(value);
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(raw);
  if (!match) return "";
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== `${year}-${month}-${day}`
    ? ""
    : `${year}-${month}-${day}`;
}

function commandText(text) {
  return String(text || "").trim().toLowerCase();
}

function cleanFlowData(flowReply, senderPhone) {
  let parsed = flowReply;
  if (typeof parsed === "string") {
    try { parsed = JSON.parse(parsed); } catch { return null; }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const fields = [
    "fullName", "targetRole", "email", "phone", "dateOfBirth", "idNumber", "location", "links", "profile", "objective", "expertise",
    "experience_1", "achievements_1", "experience_2", "achievements_2", "experience_3", "achievements_3",
    "education_1", "education_2", "education_3", "certifications_1", "certifications_2", "certifications_3",
    "expertise_1", "expertise_2", "expertise_3", "expertise_4",
    "skills_1", "skills_2", "skills_3", "skills_4",
    "technologies_1", "technologies_2", "technologies_3", "technologies_4",
    "languages_1", "languages_2", "languages_3", "languages_4",
    "projects_1", "projects_2", "projects_3",
    "awards_1", "awards_2", "awards_3", "volunteering_1", "volunteering_2", "volunteering_3",
    "references_1", "references_2", "references_3",
  ];
  const data = {};
  for (const field of fields) data[field] = safeText(parsed[field]);
  data.dateOfBirth = safeFlowDate(data.dateOfBirth);
  // Keep accepting submissions from the existing published Flow's original field names.
  data.experience_1 = data.experience_1 || safeText(parsed.experience);
  data.achievements_1 = data.achievements_1 || safeText(parsed.achievements);
  data.education_1 = data.education_1 || safeText(parsed.education);
  data.certifications_1 = data.certifications_1 || safeText(parsed.certifications);
  data.projects_1 = data.projects_1 || safeText(parsed.projects);
  data.skills_1 = data.skills_1 || safeText(parsed.skills);
  data.technologies_1 = data.technologies_1 || safeText(parsed.technologies);
  data.languages_1 = data.languages_1 || safeText(parsed.languages);
  data.expertise_1 = data.expertise_1 || safeText(parsed.expertise);
  data.awards_1 = data.awards_1 || safeText(parsed.awards);
  data.volunteering_1 = data.volunteering_1 || safeText(parsed.volunteering);
  data.references_1 = data.references_1 || safeText(parsed.references);
  data.jobs = [1, 2, 3].map((i) => ({
    heading: data[`experience_${i}`], duties: data[`achievements_${i}`].split("\n").map(editCvActivity).filter(Boolean),
  })).filter((job) => job.heading || job.duties.length);
  data.education = [data.education_1, data.education_2, data.education_3].filter(Boolean).join("\n\n");
  data.certifications = [data.certifications_1, data.certifications_2, data.certifications_3].filter(Boolean).join("\n\n");
  data.projects = [data.projects_1, data.projects_2, data.projects_3].filter(Boolean).join("\n\n");
  data.expertise = [data.expertise_1, data.expertise_2, data.expertise_3, data.expertise_4].filter(Boolean).map((item) => `- ${item}`).join("\n");
  data.awards = [data.awards_1, data.awards_2, data.awards_3].filter(Boolean).map((item) => `- ${item}`).join("\n");
  data.volunteering = [data.volunteering_1, data.volunteering_2, data.volunteering_3].filter(Boolean).join("\n\n");
  data.references = [data.references_1, data.references_2, data.references_3].filter(Boolean).join("\n\n");
  data.skills = [data.skills_1, data.skills_2, data.skills_3, data.skills_4].filter(Boolean).map((item) => `- ${item}`).join("\n");
  data.technologies = [data.technologies_1, data.technologies_2, data.technologies_3, data.technologies_4].filter(Boolean).map((item) => `- ${item}`).join("\n");
  data.languages = [data.languages_1, data.languages_2, data.languages_3, data.languages_4].filter(Boolean).map((item) => `- ${item}`).join("\n");
  if (!data.profile && data.skills_1) data.profile = `${data.targetRole} applicant with skills in ${data.skills_1.replace(/[.!]$/, "")}.`;
  if (!data.phone) data.phone = safeText(senderPhone);
  if (data.fullName.length < 3 || !data.targetRole) return null;
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return null;
  return data;
}

function checkPaymentButton(id) {
  return { id: `CV_CHECK_${id}`, title: "Check payment" };
}

function paymentButtons(id) {
  return [
    { id: `CV_WEB_${id}`, title: "Pay online" },
    { id: `CV_PAY_${id}`, title: "Use EcoCash" },
    checkPaymentButton(id),
  ];
}

function ecoCashDetailsButtons(id) {
  return [
    { id: `CV_WEB_${id}`, title: "Pay online" },
    { id: `CV_CANCEL_${id}`, title: "Cancel" },
    { id: "START", title: "New CV" },
  ];
}

function localEcoCashNumber(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (/^07\d{8}$/.test(digits)) return digits;
  if (/^2637\d{8}$/.test(digits)) return "0" + digits.slice(3);
  return null;
}

async function deliverCv(db, { data, structuredFacts, from, inboundMessageId }) {
  const now = new Date();
  const filename = `${data.fullName.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "CribMatch-CV"}.pdf`;
  const priceCents = await getCvPriceCents(db);
  const id = crypto.randomUUID();
  const accessKey = crypto.randomBytes(32).toString("base64url");
  const candidateRecordId = crypto.randomUUID();
  const expiresAt = new Date(now.getTime() + 30 * 86400000);
  await db.collection("cv_generation_jobs").updateOne({ _id: inboundMessageId }, { $setOnInsert: {
    _id: inboundMessageId, idempotencyKey: `wa:${inboundMessageId}`, channel: "whatsapp",
    status: priceCents ? "awaiting payment" : "processing", versionId: id, createdAt: now,
  }, $set: { updatedAt: now } }, { upsert: true });
  await db.collection("cv_candidate_facts").insertOne({
    _id: candidateRecordId, versionId: id, candidatePhoneDigits: normalizeCandidatePhone(from), facts: structuredFacts || data, createdAt: now, expiresAt,
  });
  if (structuredFacts) {
    await db.collection("cv_writing_preferences").insertOne({ _id: id, candidateRecordId, preferences: structuredFacts.writingPreferences, createdAt: now, expiresAt });
  }
  const version = { _id: id, candidateRecordId, status: priceCents ? "awaiting payment" : "draft", channel: "whatsapp",
    accessKey, priceCents, phoneDigits: from, filename, createdAt: now, expiresAt };
  await db.collection("cv_versions").insertOne(version);
  await recordSubmission(db, inboundMessageId, version).catch(() => {
    console.error("[cribmatch-cv-whatsapp] Could not record CV submission");
  });
  if (priceCents) {
    await sendActionButtons(db, from, `Your details are saved. Pay USD ${(priceCents / 100).toFixed(2)} to get your CV. Choose Pay online for payment options, or use EcoCash. Your CV will arrive here after payment.`, paymentButtons(id));
    return;
  }
  const pdf = await generateWhatsAppPdf(db, version, structuredFacts || data);
  await sendPdf(db, from, pdf, filename, "Your CribMatch CV draft is ready to review.", version._id);
  await sendCvNextActions(db, from);
}

async function generateWhatsAppPdf(db, version, facts) {
  const data = facts.candidate && facts.goal ? await writeCandidateCv(facts) : facts;
  const pdf = buildCvPdf(data);
  const now = new Date();
  await db.collection("cv_versions").updateOne({ _id: version._id }, { $set: { pdf, status: "draft", generatedAt: now } });
  await db.collection("cv_generated_wording").updateOne({ _id: version._id }, { $set: {
    candidateRecordId: version.candidateRecordId, wording: generatedWording(data), provider: data.provider || "template",
    createdAt: now, expiresAt: version.expiresAt,
  } }, { upsert: true });
  await db.collection("cv_generation_jobs").updateOne({ versionId: version._id }, { $set: {
    status: "completed", updatedAt: now, completedAt: now,
  } });
  return pdf;
}

export async function sendUnlockedCvOnWhatsApp(db, order) {
  if (!cvPaymentUnlocks(order) || order.channel !== "whatsapp") return null;
  const orders = db.collection("cv_payment_orders");
  const version = await db.collection("cv_versions").findOne({ _id: order._id, expiresAt: { $gt: new Date() } });
  if (!version?.phoneDigits || version.priceCents !== order.priceCents) return null;
  const claim = await orders.updateOne({
    _id: order._id, status: order.status, whatsappDelivery: { $ne: "sent" },
    $or: [{ whatsappDelivery: { $exists: false } }, { whatsappDeliveryClaimedAt: { $lt: new Date(Date.now() - 120000) } }],
  }, { $set: { whatsappDelivery: "sending", whatsappDeliveryClaimedAt: new Date() } });
  if (!claim.modifiedCount) return version.pdf ? "ready" : "generating";
  let pdf = version.pdf ? cvPdfBytes(version.pdf) : null;
  try {
    if (!pdf) {
      const record = await db.collection("cv_candidate_facts").findOne({ _id: version.candidateRecordId });
      if (!record?.facts) throw Error("CV details expired");
      pdf = await generateWhatsAppPdf(db, version, record.facts);
    }
    const caption = order.status === "waived" ? "Your CribMatch CV is attached." : "Payment confirmed. Your CribMatch CV is attached.";
    await sendPdf(db, version.phoneDigits, pdf, version.filename, caption);
  } catch {
    await orders.updateOne({ _id: order._id }, { $unset: { whatsappDelivery: "", whatsappDeliveryClaimedAt: "" } });
    return pdf ? "ready" : "generating";
  }
  await orders.updateOne({ _id: order._id }, { $set: { whatsappDelivery: "sent" }, $unset: { whatsappDeliveryClaimedAt: "" } });
  await sendCvNextActions(db, version.phoneDigits).catch(() => {});
  return "sent";
}

function paymentLink(version) {
  return cvBaseUrl() + cvCheckoutPath(version._id, version.accessKey);
}

async function handleCvPayment(db, from, id, action, supplied) {
  const version = await db.collection("cv_versions").findOne({ _id: id, phoneDigits: from, channel: "whatsapp", expiresAt: { $gt: new Date() } }, { projection: { pdf: 0 } });
  if (!version?.priceCents) {
    await sendText(db, from, "This CV payment link is no longer active. Send START to create a CV.");
    return;
  }
  let order = await db.collection("cv_payment_orders").findOne({ _id: id });
  try {
    if (action === "check" && order?.status === "pending") order = await refreshCvPayment(db, order);
    if (cvPaymentUnlocks(order)) {
      const state = await sendUnlockedCvOnWhatsApp(db, order);
      if (state === "ready") {
        await sendText(db, from, `Your PDF is available here:\n${paymentLink(version)}`);
        await sendCvNextActions(db, from);
      }
      else if (state === "generating") await sendActionButtons(db, from, "Your CV is being prepared. Tap Check payment again shortly.", [checkPaymentButton(id)]);
      return;
    }
    if (order?.status === "confirmation pending") {
      await sendActionButtons(db, from, "Payment status is not confirmed yet. If you see an EcoCash prompt, check it before approving. Tap Check payment again shortly.", [checkPaymentButton(id)]);
      return;
    }
    if (order?.status === "pending" && order.method === "ecocash") {
      await sendActionButtons(db, from, "Check your phone for the EcoCash prompt. Approve it, then tap Check payment.", [checkPaymentButton(id)]);
      return;
    }
    if (action === "web" || order?.checkoutUrl && order.status === "pending" && action !== "check") {
      await db.collection("cv_whatsapp_sessions").deleteOne({ _id: from, paymentCvId: id });
      await sendText(db, from, `Choose how to pay here:\n${paymentLink(version)}`);
      await sendActionButtons(db, from, "After paying, tap Check payment.", [checkPaymentButton(id)]);
      return;
    }
    if (action === "check") {
      if (order && !["cancelled", "checkout failed"].includes(order.status)) {
        await sendActionButtons(db, from, "I haven't received payment confirmation yet. Wait a moment, then tap Check payment again.", [checkPaymentButton(id)]);
      } else {
        await sendActionButtons(db, from, "No payment was confirmed. Choose a payment option to try again.", paymentButtons(id));
      }
      return;
    }
    if (!supplied) {
      const record = await db.collection("cv_candidate_facts").findOne({ _id: version.candidateRecordId });
      const email = record?.facts?.candidate?.email || record?.facts?.email;
      const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || "") ? email : "";
      await db.collection("cv_whatsapp_sessions").updateOne({ _id: from }, {
        $set: {
          paymentCvId: id, paymentStep: validEmail ? "phone" : "email",
          ...(validEmail ? { paymentEmail: validEmail } : {}),
          expiresAt: new Date(Date.now() + 30 * 60000),
        },
        $unset: { data: "", structuredFacts: "", ...(!validEmail ? { paymentEmail: "" } : {}) },
      }, { upsert: true });
      if (validEmail) {
        await sendActionButtons(db, from, "Please type your EcoCash number to use. Example: 0770000000.", ecoCashDetailsButtons(id));
      } else {
        await sendActionButtons(db, from, "Please type your email address.", ecoCashDetailsButtons(id));
      }
        return;
    }
    order = await startCvPayment(db, version, supplied);
    await db.collection("cv_whatsapp_sessions").deleteOne({ _id: from, paymentCvId: id });
    if (cvPaymentUnlocks(order)) await sendUnlockedCvOnWhatsApp(db, order);
    else await sendActionButtons(db, from, ["starting", "confirmation pending"].includes(order?.status)
      ? "Paynow is opening the EcoCash prompt. Check your phone, then tap Check payment."
      : "Approve the EcoCash prompt on your phone, then tap Check payment.", [checkPaymentButton(id)]);
  } catch {
    if (cvPaymentUnlocks(order)) {
      await sendText(db, from, "Your CV is available. Send START to make another CV, or DELETE to remove your details.");
      return;
    }
    await sendActionButtons(db, from, "Payment couldn't start. Choose an option to try again.", paymentButtons(id));
  }
}

async function handleIncomingMessage(db, { id: inboundMessageId, from, text, flowReply }) {
  const normalized = commandText(text);
  const button = /^cv_(pay|check|web|cancel)_([0-9a-f-]{36})$/.exec(normalized);
  const pay = /^pay\s+([0-9a-f-]{36})\s+(\+?2637\d{8}|07\d{8})\s+([^\s@]+@[^\s@]+\.[^\s@]+)$/i.exec(text);
  if (button || pay) {
    if (button?.[1] === "cancel") {
      await db.collection("cv_whatsapp_sessions").deleteOne({ _id: from, paymentCvId: button[2] });
      await sendActionButtons(db, from, "EcoCash setup cancelled. Your CV is still saved.", [
        { id: `CV_WEB_${button[2]}`, title: "Pay online" },
        { id: `CV_PAY_${button[2]}`, title: "Use EcoCash" },
        { id: "START", title: "New CV" },
      ]);
      return;
    }
    return button ? handleCvPayment(db, from, button[2], button[1])
      : handleCvPayment(db, from, pay[1].toLowerCase(), "pay", { phone: pay[2].replace(/^\+?263/, "0"), email: pay[3] });
  }
  if (flowReply) {
    let structuredFacts = null;
    let data = null;
    let parsedFlow = flowReply;
    if (typeof parsedFlow === "string") {
      try { parsedFlow = JSON.parse(parsedFlow); } catch { parsedFlow = null; }
    }
    const flowValues = parsedFlow?.data && typeof parsedFlow.data === "object" && !Array.isArray(parsedFlow.data)
      ? parsedFlow.data
      : parsedFlow;
    if (flowValues && (flowValues.schemaVersion === 2 || flowValues.targetRoleId || flowValues.goal || flowValues.facts)) {
      const sourceFacts = flowValues.facts || flowValues;
      structuredFacts = candidateFactsFromFlowPayload(sourceFacts);
      if (!structuredFacts.candidate.phone) structuredFacts.candidate.phone = from;
      if (structuredFacts.candidate.fullName.length >= 3 && structuredFacts.goal.targetRole && (!structuredFacts.candidate.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(structuredFacts.candidate.email))) data = candidateFactsToPdfData(structuredFacts);
    } else data = cleanFlowData(flowValues, from);
    if (!data) {
      await sendText(db, from, "Some details were missing. Send START to try again.");
      return;
    }
    await deliverCv(db, { data, structuredFacts, from, inboundMessageId });
    await db.collection("cv_whatsapp_sessions").deleteOne({ _id: from });
    return;
  }
  if (["delete", "delete my data"].includes(normalized)) {
    const candidateFacts = db.collection("cv_candidate_facts");
    const matchingCandidates = await candidateFacts.find({ candidatePhoneDigits: normalizeCandidatePhone(from) }).project({ versionId: 1 }).toArray();
    const matchingIds = matchingCandidates.map((record) => record.versionId);
    if (matchingIds.length) {
      await Promise.all([
        candidateFacts.deleteMany({ versionId: { $in: matchingIds } }),
        db.collection("cv_writing_preferences").deleteMany({ _id: { $in: matchingIds } }),
        db.collection("cv_generated_wording").deleteMany({ _id: { $in: matchingIds } }),
        db.collection("cv_versions").deleteMany({ _id: { $in: matchingIds } }),
        db.collection("cv_generation_jobs").updateMany({ versionId: { $in: matchingIds }, status: { $in: ["queued", "processing", "awaiting payment"] } }, { $set: { status: "cancelled", updatedAt: new Date() } }),
      ]);
    }
    await db.collection("cv_whatsapp_submissions").deleteMany({ phone: from });
    await db.collection("cv_whatsapp_sessions").deleteOne({ _id: from });
    await db.collection("cv_whatsapp_orders").deleteMany({ phone: from });
    await eraseWhatsAppHistory(db, from);
    await sendText(db, from, "Your saved CV details and conversation history have been deleted. Send START to open the CV form again.", { record: false });
    return;
  }
  if (["start", "hi", "hello", "cv", "resume", "create cv", "create my cv"].includes(normalized)) {
    await db.collection("cv_whatsapp_sessions").deleteOne({ _id: from });
    await sendCvFlow(db, from);
    return;
  }
  if (normalized === "check payment") {
    const version = await db.collection("cv_versions").findOne({
      phoneDigits: from, channel: "whatsapp", priceCents: { $gt: 0 }, expiresAt: { $gt: new Date() },
    }, { sort: { createdAt: -1 }, projection: { _id: 1 } });
    if (version) { await handleCvPayment(db, from, version._id, "check"); return; }
    await sendText(db, from, "I couldn't find a payment for this CV. Send START to make a CV.");
    return;
  }
  const sessions = db.collection("cv_whatsapp_sessions");
  const draft = await sessions.findOne({ _id: from, expiresAt: { $gt: new Date() } });
  if (draft?.paymentCvId && text) {
    const details = /^(\+?2637\d{8}|07\d{8})\s+([^\s@]+@[^\s@]+\.[^\s@]+)$/i.exec(text);
    if (details) {
      await handleCvPayment(db, from, draft.paymentCvId, "pay", {
        phone: localEcoCashNumber(details[1]), email: details[2],
      });
      return;
    }
    if (draft.paymentStep !== "phone") {
      const email = String(text).trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        await sendActionButtons(db, from, "Enter a valid email address.", ecoCashDetailsButtons(draft.paymentCvId));
        return;
      }
      await sessions.updateOne({ _id: from }, {
        $set: { ...draft, paymentStep: "phone", paymentEmail: email, expiresAt: new Date(Date.now() + 30 * 60000) },
      }, { upsert: true });
      await sendActionButtons(db, from, "Please type your EcoCash number to use. Example: 0770000000.", ecoCashDetailsButtons(draft.paymentCvId));
      return;
    }
    const phone = localEcoCashNumber(text);
    if (!phone) {
      await sendActionButtons(db, from, "That number doesn't look right. Send a Zimbabwe mobile number, for example: 0770000000.", ecoCashDetailsButtons(draft.paymentCvId));
      return;
    }
    await handleCvPayment(db, from, draft.paymentCvId, "pay", { phone, email: draft.paymentEmail });
    return;
  }
  if (draft && text) {
    const extra = normalized === "cv_skip_details" || normalized === "create cv now" ? "" : safeText(text).slice(0, 600);
    if (extra && !/[a-z]{3}/i.test(extra)) {
      await sendText(db, from, "Please describe an activity in a sentence, or choose Create CV now.");
      return;
    }
    let { data, structuredFacts } = draft;
    if (extra) {
      if (structuredFacts) {
        structuredFacts = { ...structuredFacts, practicalActivity: extra };
        data = candidateFactsToPdfData(structuredFacts);
      } else {
        data = { ...data, practicalActivity: writeCvParagraph(extra) };
      }
    }
    await deliverCv(db, { data, structuredFacts, from, inboundMessageId });
    await sessions.deleteOne({ _id: from, expiresAt: draft.expiresAt });
    return;
  }
  await sendText(db, from, "Send START to make a CV, or tap Check payment on your payment message.");
}

export async function handleResumeWhatsAppWebhook(payload) {
  const messages = getIncomingMessages(payload);
  if (!messages.length) return { processed: 0 };
  const db = await getDatabase();
  const received = db.collection(WHATSAPP_HISTORY);
  await db.collection("cv_whatsapp_submissions").createIndex({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 }).catch(() => {});
  await db.collection("cv_whatsapp_sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch(() => {});
  await received.createIndex({ createdAt: 1 }, { expireAfterSeconds: HISTORY_DAYS * DAY_MS / 1000 }).catch(() => {});
  await Promise.all([
    ...["cv_candidate_facts", "cv_writing_preferences", "cv_generated_wording", "cv_versions"].map((name) => db.collection(name).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch(() => {})),
    db.collection("cv_candidate_facts").createIndex({ candidatePhoneDigits: 1 }).catch(() => {}),
    received.createIndex({ phone: 1, createdAt: -1, _id: -1 }).catch(() => {}),
  ]);
  let processed = 0;
  for (const message of messages) {
    try {
      await received.insertOne(inboundHistory(message));
    } catch (error) {
      if (error?.code === 11000) continue;
      throw error;
    }
    try {
      await handleIncomingMessage(db, message);
      processed += 1;
    } catch {
      console.error("[cribmatch-cv-whatsapp] Flow handling failed");
      await sendText(db, message.from, "I couldn't complete that step. Send START to reopen the CV form.").catch(() => {});
    }
  }
  return { processed };
}
