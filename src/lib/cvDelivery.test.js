import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Paynow } from "paynow";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { CV_FLOW_V2_JSON } from "./cvWhatsAppFlowV2";
import { CV_FLOW_V3_JSON } from "./cvWhatsAppFlowV3";
import CV_FLOW_V4_JSON from "../../cribmatch-full-cv-builder-v4.flow.json";
import { makeCvWhatsAppFlowV4 } from "./cvWhatsAppFlowV4";
import { CV_TEMPLATES, ROLE_LIBRARY, SKILL_LABELS, TARGET_JOB_GROUPS, TASK_LABELS } from "./cvBuilderConfig";
import { buildCvPdf } from "./cvPdf";
import { cleanCandidateFacts, candidateFactsFromFlowPayload, writeCandidateCv } from "./cvWriting";

const db = vi.hoisted(() => ({ collection: vi.fn() }));
vi.mock("@/lib/mongodb", () => ({ default: Promise.resolve({ db: () => db }) }));
import { handleResumeWhatsAppWebhook } from "./whatsappResumeBuilder";
import { GET as previewCv } from "@/app/api/cv/preview/route";
import { GET as getCvVersion } from "@/app/api/cv/version/[id]/route";
import { POST as generateWebCv } from "@/app/api/cv/generate/route";

const teacher = {
  fullName: "Rudo Moyo", phone: "0770000000", location: "Gweru", targetRoleId: "school_teacher",
  targetRole: "Secondary school mathematics teacher", applicationType: "employment", template: "modern",
  experience_1: "Mathematics teacher", employer_1: "Example Secondary School", classes_1: "Form 3 Mathematics",
  startDate_1: "2021", current_1: true, workTasks_1_school_teacher: ["lesson_plans", "marking_work"],
  result_1: "I prepared 12 revision worksheets", add_experience_2: true,
  experience_2: "Teaching assistant", employer_2: "Example Primary School", startDate_2: "2019", endDate_2: "2020",
  classes_2: "Grade 6 Mathematics", manualDuties_2: true, achievements_2: "I ran the Friday maths club.",
  education_1: "Diploma in Education", institution_1: "Example Teachers' College", educationEndYear_1: "2018",
  educationStatus_1: "completed", skillSuggestions_school_teacher: ["assessment", "class_management"],
  languages_1: "Shona and English", availability: "One month's notice",
};

const sparse = {
  fullName: "Tariro Dube", phone: "0770000001", targetRoleId: "school_teacher", targetRole: "Primary school teacher",
  applicationType: "internship", targetField: "primary education", projects_1: "Reading circle", projectsDescription_1: "I helped with a reading circle at school",
  skills_1: "Reading aloud", languages_1: "Shona", template: "classic",
};

const student = {
  fullName: "Tendai Ncube", targetRoleId: "administration", targetRole: "Records assistant", phone: "0770000002",
  applicationType: "industrial_attachment", targetField: "Records management", attachmentStartDate: "2027-01-04",
  attachmentDuration: "Six months", education_1: "Diploma in Records Management", institution_1: "Example College",
  educationStatus_1: "current", educationEndYear_1: "2027", educationCoursework_1: "Document classification",
  projects_1: "Archive index", projectsDescription_1: "I created a subject index for a class archive",
  certifications_1: "Introductory cataloguing", technologies_1: "Spreadsheets", practicalActivity: "I organised class files",
  volunteering: "I helped at a library", template: "compact",
};

// Replay the exported navigation payloads rather than injecting the final facts directly.
function completeForm(answers, flow = CV_FLOW_V2_JSON) {
  let screen = flow.screens[0];
  let data = {};
  while (screen) {
    const components = screen.layout.children[0].children;
    const action = components.at(-1)["on-click-action"];
    const names = new Set();
    function visit(items) {
      for (const item of items) {
        if (item.name) names.add(item.name);
        if (item.then) visit(item.then);
      }
    }
    visit(components);
    const payload = {};
    for (const [key, reference] of Object.entries(action.payload)) {
      const [, source, id] = reference.match(/^\$\{(form|data)\.(\w+)\}$/);
      expect(source === "form" ? names.has(id) : Object.hasOwn(screen.data, id)).toBe(true);
      payload[key] = (source === "form" ? answers : data)[id];
    }
    if (action.name === "complete") return payload;
    data = payload;
    screen = flow.screens.find((s) => s.id === action.next.name);
  }
  throw Error("Flow never submitted");
}

async function readPdf(bytes, sample, sidebar) {
  if (process.env.CV_REVIEW_DIR) writeFileSync(join(process.env.CV_REVIEW_DIR, sample + ".pdf"), bytes);
  const pdf = await getDocument({ data: Uint8Array.from(bytes), useSystemFonts: true }).promise;
  const pages = [];
  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      expect(page.view[2]).toBeCloseTo(595.28, 1);
      expect(page.view[3]).toBeCloseTo(841.89, 1);
      const content = await page.getTextContent();
      const visible = content.items.filter((item) => item.str?.trim());
      for (const item of visible) {
        expect(item.transform[4]).toBeGreaterThan(35);
        expect(item.transform[4] + item.width).toBeLessThan(560);
        expect(item.transform[5]).toBeGreaterThan(24);
      }
      if (i === 1 && sidebar) {
        const contact = visible.find((item) => item.str === "CONTACT");
        const profile = visible.find((item) => item.str.toLowerCase() === "professional profile");
        expect(contact).toBeDefined();
        expect(profile).toBeDefined();
        const offset = contact.transform[4] - profile.transform[4];
        expect(sidebar === "left" ? -offset : offset).toBeGreaterThan(140);
      }
      if (i > 1) {
        const bodyBaselines = visible.map((item) => page.view[3] - item.transform[5]).filter((y) => y >= 72 && y <= 780);
        expect(Math.min(...bodyBaselines)).toBeLessThan(116);
      }
      pages.push(content.items.map((item) => item.str).join(" ").replace(/\s+/g, " "));
    }
  } finally { await pdf.destroy(); }
  return pages;
}

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("WHATSAPP_API_TOKEN", "test");
  vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "123");
  vi.stubEnv("WHATSAPP_BUSINESS_ACCOUNT_ID", "456");
  vi.stubEnv("WHATSAPP_CV_FLOW_ID", "");
  vi.stubEnv("WHATSAPP_CV_FLOW_V3_ID", "");
  vi.stubEnv("WHATSAPP_CV_FLOW_V4_ID", "");
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

function storage(priceCents = null) {
  const rows = priceCents === null ? {} : { cv_settings: [{ _id: "cv-pricing", priceCents }] };
  const sessions = new Map();
  db.collection.mockImplementation((name) => ({
    createIndex: vi.fn(async () => {}),
    findOne: async (query) => (rows[name] || []).find((row) => (query._id ? row._id === query._id : row.reference === query.reference) && (!query.phoneDigits || row.phoneDigits === query.phoneDigits)) || null,
    updateOne: async (query, update, options) => {
      let row = (rows[name] ||= []).find((item) => query._id ? item._id === query._id : item.versionId === query.versionId);
      if (!row && options?.upsert) {
        row = { _id: query._id, ...update.$setOnInsert };
        rows[name].push(row);
      }
      if (!row || (typeof query.status === "string" && row.status !== query.status) || row.whatsappDelivery === "sent" && query.whatsappDelivery) return { modifiedCount: 0 };
      Object.assign(row, update.$set);
      for (const key of Object.keys(update.$unset || {})) delete row[key];
      return { modifiedCount: 1 };
    },
    ...(name === "cv_whatsapp_sessions" ? {
      updateOne: async ({ _id }, { $set }) => { sessions.set(_id, $set); },
      findOne: async ({ _id }) => sessions.get(_id),
      deleteOne: async ({ _id }) => { sessions.delete(_id); },
    } : {}),
    insertOne: async (row) => { (rows[name] ||= []).push(row); },
  }));
  return rows;
}
function webhook(message) {
  return { entry: [{ changes: [{ value: { messages: [{ from: "263770000000", ...message }] } }] }] };
}

describe("WhatsApp CV delivery", () => {
  it("starts an EcoCash request in chat and generates the PDF only after confirmed payment", async () => {
    vi.stubEnv("APP_BASE_URL", "https://example.invalid");
    vi.stubEnv("CV_PAYNOW_INTEGRATION_ID", "123");
    vi.stubEnv("CV_PAYNOW_INTEGRATION_KEY", "test-key");
    const signer = new Paynow("123", "test-key");
    const signed = (fields) => new Response(new URLSearchParams({ ...fields, hash: signer.generateHash(fields, "test-key") }));
    const rows = storage(250);
    const messages = [];
    const pollurl = "https://www.paynow.co.zw/interface/checkpayment/?guid=test";
    let uploads = 0;
    vi.stubGlobal("fetch", vi.fn(async (url, init) => {
      if (url.endsWith("/remotetransaction")) {
        expect(init.body.get("phone")).toBe("0770000000");
        expect(init.body.get("method")).toBe("ecocash");
        expect(init.body.get("amount")).toBe("2.5");
        return signed({ status: "Ok", pollurl });
      }
      if (url === pollurl) return signed({
        reference: rows.cv_payment_orders[0].reference, paynowreference: "Test123", status: "Paid", amount: "2.50",
      });
      if (url.endsWith("/media")) {
        uploads++;
        expect(init.body.get("file").type).toBe("application/pdf");
        return Response.json({ id: "paid_cv" });
      }
      expect(url).toMatch(/\/messages$/);
      messages.push(JSON.parse(init.body));
      return Response.json({ messages: [{ id: "test-out-" + messages.length }] });
    }));
    const answers = { fullName: "Fictional Teacher", targetRole: "Teacher", email: "teacher@example.invalid", profile: "Teaches Form Three Mathematics and prepares weekly practice exercises." };
    await handleResumeWhatsAppWebhook(webhook({ id: "priced", interactive: { nfm_reply: { response_json: JSON.stringify(answers) } } }));
    const version = rows.cv_versions[0];
    expect(version).toMatchObject({ priceCents: 250, channel: "whatsapp", status: "awaiting payment" });
    expect(version.pdf).toBeUndefined();
    expect(rows.cv_generated_wording).toBeUndefined();
    expect(messages[0].interactive.body.text).toContain("USD 2.50");
    expect(messages[0].interactive.action.buttons.map(({ reply }) => reply.title)).toEqual([
      "Pay online", "Use EcoCash", "Check payment",
    ]);
    expect(messages[0].interactive.body.text.length).toBeLessThan(200);

    await handleResumeWhatsAppWebhook(webhook({ id: "foreign", from: "263771111111", text: { body: "CV_PAY_" + version._id } }));
    expect(rows.cv_payment_orders).toBeUndefined();
    await handleResumeWhatsAppWebhook(webhook({ id: "web-checkout", text: { body: "CV_WEB_" + version._id } }));
    expect(messages.find((message) => message.text?.body?.includes("/cv/checkout/"))?.text.body)
      .toContain("/cv/checkout/" + version._id + "?key=" + encodeURIComponent(version.accessKey));
    const history = rows.cv_whatsapp_received_messages;
    expect(history.find(({ _id }) => _id === "priced")).toMatchObject({
      direction: "inbound", text: "Submitted the CV form", versionId: version._id, priceCents: 250,
    });
    expect(history.find(({ text }) => text?.includes("/cv/checkout/"))?.text).toContain("?key=[hidden]");
    expect(JSON.stringify(history)).not.toContain(version.accessKey);
    expect(JSON.stringify(history)).not.toContain(answers.email);
    expect(messages.at(-1).interactive.action.buttons.map(({ reply }) => reply)).toEqual([
      { id: "CV_CHECK_" + version._id, title: "Check payment" },
    ]);
    expect(rows.cv_payment_orders).toBeUndefined();
    await handleResumeWhatsAppWebhook(webhook({ id: "pay", text: { body: "CV_PAY_" + version._id } }));
    expect(rows.cv_payment_orders).toBeUndefined();
    expect(messages.at(-1).interactive.body.text).toBe("Please type your EcoCash number to use. Example: 0770000000.");
    expect(messages.at(-1).interactive.action.buttons.map(({ reply }) => reply.title)).toEqual([
      "Pay online", "Cancel", "New CV",
    ]);
    await handleResumeWhatsAppWebhook(webhook({ id: "ecocash-number", text: { body: "0770000000" } }));
    expect(rows.cv_payment_orders[0]).toMatchObject({ method: "ecocash", status: "pending" });
    expect(messages.at(-1).interactive.action.buttons.map(({ reply }) => reply)).toEqual([
      { id: "CV_CHECK_" + version._id, title: "Check payment" },
    ]);
    expect(version.pdf).toBeUndefined();
    expect(uploads).toBe(0);

    await handleResumeWhatsAppWebhook(webhook({ id: "check", text: { body: "CV_CHECK_" + version._id } }));
    expect(rows.cv_payment_orders[0]).toMatchObject({ status: "paid", whatsappDelivery: "sent" });
    expect(version.pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(messages.find((message) => message.type === "document")).toMatchObject({ document: { id: "paid_cv" }, to: "263770000000" });
    expect(messages.at(-1).interactive.action.buttons.map(({ reply }) => reply.title)).toEqual([
      "Make another CV", "Delete my data",
    ]);
    await handleResumeWhatsAppWebhook(webhook({ id: "check-again", text: { body: "CV_CHECK_" + version._id } }));
    expect(uploads).toBe(1);
  });
  it("preserves the original structured Flow asset", () => {
    expect(JSON.parse(readFileSync("cribmatch-full-cv-builder-v2.flow.json", "utf8"))).toEqual(CV_FLOW_V2_JSON);
  });
  it("offers the same jobs in the website and the expanded WhatsApp Flow", () => {
    const asset = JSON.parse(readFileSync("cribmatch-full-cv-builder-v3.flow.json", "utf8"));
    expect(asset).toEqual(CV_FLOW_V3_JSON);
    const options = asset.screens[0].layout.children[0].children.find(({ name }) => name === "targetRoleId")["data-source"];
    const jobs = ROLE_LIBRARY.map(({ id }) => id).sort();
    expect(jobs.length).toBeGreaterThan(100);
    expect(options.map(({ id }) => id).sort()).toEqual(jobs);
    expect(new Set(jobs).size).toBe(jobs.length);
    expect(options.every(({ title }) => title.length <= 30)).toBe(true);
    expect(TARGET_JOB_GROUPS.flatMap(({ roles }) => roles.map(({ id }) => id)).sort()).toEqual(jobs.filter((id) => id !== "other"));
    expect(ROLE_LIBRARY.every(({ tasks, skills }) => tasks.every((id) => TASK_LABELS[id]) && skills.every((id) => SKILL_LABELS[id]))).toBe(true);
  });
  it("requires the same five templates as the website before the WhatsApp goal screen", () => {
    expect(CV_FLOW_V4_JSON).toEqual(makeCvWhatsAppFlowV4((id) => readFileSync("public/cv-templates/" + id + ".jpg", "base64")));
    const [picker, goal] = CV_FLOW_V4_JSON.screens;
    expect([picker.id, goal.id]).toEqual(["TEMPLATE", "GOAL"]);
    const choice = picker.layout.children[0].children.find(({ name }) => name === "template");
    expect(choice.required).toBe(true);
    expect(choice["data-source"].map(({ id }) => id)).toEqual(CV_TEMPLATES.map(({ id }) => id));
    for (const option of choice["data-source"]) {
      expect(Buffer.from(option.image, "base64").length).toBeLessThan(100000);
      const answers = completeForm({ ...teacher, template: option.id }, CV_FLOW_V4_JSON);
      expect(candidateFactsFromFlowPayload(answers).template).toBe(option.id);
    }
  });
  it("sends a driver CV when the form is submitted without asking for extra text", async () => {
    storage();
    const messages = [];
    let uploaded;
    vi.stubGlobal("fetch", vi.fn(async (url, init) => {
      if (url.endsWith("/media")) {
        uploaded = Buffer.from(await init.body.get("file").arrayBuffer());
        return Response.json({ id: "driver_cv" });
      }
      messages.push(JSON.parse(init.body));
      return Response.json({});
    }));
    const response_json = JSON.stringify(completeForm({
      fullName: "Kuda Ndlovu", targetRole: "Driver", targetRoleId: "driver", applicationType: "employment",
    }));
    await handleResumeWhatsAppWebhook(webhook({ id: "driver-form", interactive: { nfm_reply: { response_json } } }));
    expect(uploaded).toBeInstanceOf(Buffer);
    expect(messages.some((message) => message.interactive?.body?.text.includes("needs a few details"))).toBe(false);
    const pages = await readPdf(uploaded, "driver-form-only");
    expect(pages).toHaveLength(1);
    const text = pages[0];
    expect(text.toLowerCase()).toContain("kuda ndlovu");
    expect(text).toMatch(/Role focus.*Transport and deliveries.*Vehicle care and trip preparation.*Routes and records/i);
    expect(text).not.toMatch(/driving licence|years of experience/i);
    expect(messages.find((msg) => msg.type === "document")).toMatchObject({ document: { id: "driver_cv" } });
  });
  it("only asks for email when EcoCash is selected", async () => {
    vi.stubEnv("APP_BASE_URL", "https://example.invalid");
    const rows = storage(250);
    const messages = [];
    vi.stubGlobal("fetch", vi.fn(async (_url, init) => {
      messages.push(JSON.parse(init.body));
      return Response.json({});
    }));
    await handleResumeWhatsAppWebhook(webhook({
      id: "no-email-cv",
      interactive: { nfm_reply: { response_json: JSON.stringify({
        fullName: "Fictional Applicant", targetRole: "Office assistant",
        profile: "I have helped organize classroom books and keep simple records.",
      }) } },
    }));
    const version = rows.cv_versions[0];
    await handleResumeWhatsAppWebhook(webhook({ id: "no-email-web", text: { body: "CV_WEB_" + version._id } }));
    expect(messages.find((message) => message.text?.body?.includes("/cv/checkout/"))).toBeDefined();
    expect(messages.at(-1).interactive.action.buttons[0].reply.title).toBe("Check payment");
    expect(messages.some((message) => message.text?.body?.includes("EcoCash needs an email"))).toBe(false);

    await handleResumeWhatsAppWebhook(webhook({ id: "no-email-ecocash", text: { body: "CV_PAY_" + version._id } }));
    expect(messages.at(-1).interactive.body.text).toBe("Please type your email address.");
    expect(messages.at(-1).interactive.action.buttons.map(({ reply }) => reply.title)).toEqual([
      "Pay online", "Cancel", "New CV",
    ]);
    await handleResumeWhatsAppWebhook(webhook({ id: "email", text: { body: "roland@example.invalid" } }));
    expect(messages.at(-1).interactive.body.text).toBe("Please type your EcoCash number to use. Example: 0770000000.");
    await handleResumeWhatsAppWebhook(webhook({ id: "cancel-ecocash", text: { body: "CV_CANCEL_" + version._id } }));
    expect(messages.at(-1).interactive.body.text).toContain("EcoCash setup cancelled");
    expect(messages.at(-1).interactive.action.buttons.map(({ reply }) => reply.title)).toEqual([
      "Pay online", "Use EcoCash", "New CV",
    ]);
    expect(rows.cv_payment_orders).toBeUndefined();
  });
  it.each([["teacher", {
    ...teacher, targetRoleId: "other",
    otherTasks_1: "Taught Form 3 Mathematics\nPlanned lessons", manualDuties_1: true, achievements_1: "Prepared 12 revision worksheets",
    otherTasks_2: "Supported Grade 6 Mathematics", education_1: "Diploma in Education, Example Teachers' College",
  }], ["short", sparse], ["legacy", {
    fullName: "Older Applicant", targetRole: "Teacher", experience_1: "School A", achievements_1: "Ran chess club",
    experience_2: "School B", achievements_2: "Taught reading", profile: "My original summary.",
  }]])("returns the %s applicant's searchable A4 PDF to the sender", async (name, answers) => {
    const rows = storage(), messages = [];
    let uploaded;
    vi.stubGlobal("fetch", vi.fn(async (url, init) => {
      expect(url).toContain("graph.facebook.com");
      if (url.includes("/flows?")) return Response.json({ data: [] });
      if (url.endsWith("/flows")) {
        expect(init.body.get("name")).toBe("CribMatch Full CV Builder V4");
        expect(JSON.parse(init.body.get("flow_json")).screens[0].id).toBe("TEMPLATE");
        return Response.json({ id: "published_flow" });
      }
      if (url.endsWith("/media")) {
        const file = init.body.get("file");
        expect(file.type).toBe("application/pdf");
        uploaded = Buffer.from(await file.arrayBuffer());
        return Response.json({ id: "cv_media" });
      }
      messages.push(JSON.parse(init.body));
      return Response.json({ messages: [{ id: "message" }] });
    }));
    expect(await handleResumeWhatsAppWebhook(webhook({ id: "start", text: { body: "START" } }))).toEqual({ processed: 1 });
    expect(messages[0].interactive.action.parameters.flow_action_payload.screen).toBe("TEMPLATE");
    expect(messages[0].interactive.body.text).toContain("Choose your CV template");
    const submitted = name === "legacy" ? answers : completeForm(answers, CV_FLOW_V4_JSON);
    expect(await handleResumeWhatsAppWebhook(webhook({ id: "complete", interactive: { nfm_reply: { response_json: JSON.stringify(submitted) } } }))).toEqual({ processed: 1 });
    expect(messages.find((msg) => msg.type === "document")).toMatchObject({ to: "263770000000", document: { id: "cv_media" } });
    const text = (await readPdf(uploaded, name)).join(" ");
    expect(text.toLowerCase()).toContain(answers.fullName.toLowerCase());
    if (name === "teacher") {
      expect(text).toMatch(/Example Secondary School.*Form 3 Mathematics.*Planned lessons.*12 revision worksheets.*Example Primary School.*Grade 6 Mathematics.*I ran the Friday maths club/);
      expect(text).toContain("Example Teachers' College");
      expect(text).not.toContain("school clubs");
    } else if (name === "short") {
      expect(text).toContain("Helped with a reading circle at school.");
      expect(text).toContain("Reading circle");
      expect(rows.cv_candidate_facts[0].facts.workExperience).toEqual([]);
      expect(text).not.toMatch(/excellent|references/i);
    } else {
      expect(text).toMatch(/My original summary.*School A.*Ran chess club.*School B.*Taught reading/);
    }
    if (name !== "legacy") {
      expect(rows.cv_versions[0].pdf).toEqual(uploaded);
      expect(rows.cv_candidate_facts[0].facts.template).toBe(answers.template);
      if (answers.template === "classic") expect(uploaded.includes(Buffer.from("Noto#20Serif"))).toBe(true);
      expect(rows.cv_generated_wording[0].provider).toBe("template");
    }
  });
});

describe("web PDFs and grounded writing", () => {
  it("previews the filled-in teacher application without WhatsApp, storage or payment", async () => {
    vi.stubGlobal("fetch", vi.fn(() => { throw Error("Preview must be local"); }));
    const result = previewCv();
    expect(result.status).toBe(200);
    const pages = await readPdf(Buffer.from(await result.arrayBuffer()), "complete-teacher-sample");
    const text = pages.join(" ");
    expect(text).toMatch(/Example Heights Secondary School.*Example Valley Primary School.*Example Teachers/i);
    expect(text).toContain("Form 3 revision pack");
    expect(text).toContain("Pat Moyo");
  });

  it("gates the candidate download and unlocks it after verified payment", async () => {
    const version = { _id: "draft", accessKey: "demo-key", priceCents: 250, filename: "example.pdf", pdf: Buffer.from("%PDF-test") };
    let order = { status: "pending" };
    db.collection.mockImplementation((name) => ({ findOne: async () => name === "cv_versions" ? version : order }));
    const params = { id: version._id };
    const request = new Request("http://localhost/api/cv/version/draft?key=demo-key");
    expect((await getCvVersion(request, { params })).status).toBe(402);
    order = { status: "paid" };
    const paid = await getCvVersion(request, { params });
    expect(paid.status).toBe(200);
    expect(await paid.text()).toBe("%PDF-test");
    order = { status: "waived" };
    expect((await getCvVersion(request, { params })).status).toBe(200);
    expect((await getCvVersion(new Request("http://localhost/api/cv/version/draft?key=wrong"), { params })).status).toBe(404);
  });
  it("generates an attachment CV through the web API", async () => {
    const rows = storage(350);
    const facts = candidateFactsFromFlowPayload(student);
    const result = await generateWebCv(new Request("http://localhost/api/cv/generate", { method: "POST", body: JSON.stringify({ facts }) }));
    expect(result.status).toBe(200);
    expect((await result.json()).priceCents).toBe(350);
    expect(rows.cv_versions[0].priceCents).toBe(350);
    const text = (await readPdf(rows.cv_versions[0].pdf, "attachment")).join(" ");
    expect(text).toMatch(/industrial attachment in Records management.*Education.*Example College.*expected 2027.*Document classification.*Archive index.*Created a subject index/i);
    for (const value of ["2027-01-04", "Six months", "Introductory cataloguing", "Spreadsheets", "Organised class files", "Helped at a library"]) expect(text).toContain(value);
  });
  it.each(CV_TEMPLATES.map(({ id }) => id))("previews the %s design using the public PDF route", async (template) => {
    const response = previewCv(new Request("http://localhost/api/cv/preview?template=" + template));
    expect(response.headers.get("Content-Disposition")).toContain("CribMatch-Sample-" + template);
    const sidebar = { elegant: "left", stylish: "right" }[template];
    const pages = await readPdf(Buffer.from(await response.arrayBuffer()), "template-" + template, sidebar);
    const text = pages.join(" ");
    expect(text).toContain("Tariro Nyamunda");
    expect(text).toContain("Mathematics teacher");
    expect(pages.find((page) => page.includes("Form 3 revision pack"))).toContain("Created a set of worked examples");
  });
  it.each(CV_TEMPLATES.map(({ id }) => id))("retains every numbered duty in the %s design across page breaks", async (template) => {
    const facts = cleanCandidateFacts({
      candidate: { fullName: "Rudo Moyo" }, goal: { targetRoleId: "school_teacher" },
      workExperience: Array.from({ length: 5 }, (_, job) => ({
        role: "Science teacher", employer: "Example School " + (job + 1),
        otherTasks: Array.from({ length: 8 }, (_, i) => `Prepared materials for practical lesson ${job + 1}.${i + 1}`).join("\n"),
      })), references: "Final referee supplied", template,
    });
    const pages = await readPdf(buildCvPdf(await writeCandidateCv(facts)), "long-" + template);
    expect(pages.length).toBeGreaterThan(1);
    const text = pages.join(" ");
    let previous = -1;
    for (let job = 1; job <= 5; job++) {
      for (const phrase of ["Example School " + job, ...Array.from({ length: 8 }, (_, i) => `practical lesson ${job}.${i + 1}`)]) {
        const index = text.indexOf(phrase);
        expect(index).toBeGreaterThan(previous); previous = index;
      }
    }
    expect(pages.at(-1)).toContain("Final referee supplied");
    expect(text).not.toMatch(/role focus/i);
  });
  it("suppresses stale identity and additional-entry answers", () => {
    const payload = { ...teacher, includeIdentity: false, dateOfBirth: "2001-02-03", idNumber: "private", add_experience_2: false };
    const facts = candidateFactsFromFlowPayload(payload);
    expect(facts.workExperience).toHaveLength(1);
    expect(facts.candidate.dateOfBirth).toBe(""); expect(facts.candidate.idNumber).toBe("");
    expect(candidateFactsFromFlowPayload({ ...payload, includeIdentity: true }).candidate.dateOfBirth).toBe("2001-02-03");
  });
  it.each(["accepted", "invented", "invalid"])("handles %s AI edits per job and honours manual preferences", async (mode) => {
    vi.stubEnv("GEMINI_API_KEY", "test");
    const facts = candidateFactsFromFlowPayload({ ...teacher, aiConsent: true, profileManual: true,
      profileManualText: "My own profile.", omitObjective: true, references: "Private referee", result_1: "I helped with 12 lessons" });
    vi.stubGlobal("fetch", vi.fn(async (_, init) => {
      const prompt = JSON.parse(init.body).input;
      for (const privateText of [teacher.fullName, teacher.phone, teacher.employer_1, "My own profile", teacher.achievements_2, "Private referee"]) expect(prompt).not.toContain(privateText);
      const source = JSON.parse(prompt.split("\n").at(-1));
      const edits = { ...source, job_0_result: mode === "accepted" ? "Assisted with 12 lessons." : "Led 20 lessons." };
      return Response.json({ output_text: mode === "invalid" ? "invalid" : JSON.stringify(edits) });
    }));
    const cv = await writeCandidateCv(facts);
    expect(cv.jobs[0].result).toBe(mode === "accepted" ? "Assisted with 12 lessons." : "Helped with 12 lessons.");
    expect(cv.provider).toBe(mode === "accepted" ? "gemini" : "template");
    expect(cv.jobs[1].result).toBe(teacher.achievements_2);
    expect(cv.profile).toBe("My own profile."); expect(cv.objective).toBe("");
  });
});

