import { describe, expect, it, vi } from "vitest";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { candidateFactsFromFlowPayload, candidateFactsToPdfData, cleanCandidateFacts, writeCandidateCv } from "@/lib/cvWriting";
import { buildCvPdf } from "@/lib/cvPdf";

describe("CV facts and wording", () => {
  it("converts the flat WhatsApp Flow response into candidate facts", () => {
    const facts = candidateFactsFromFlowPayload({
      applicationType: "employment",
      targetRoleId: "domestic_worker",
      targetRole: "Domestic Worker",
      fullName: "Alex Test Candidate",
      phone: "0770000000",
      email: "alex.candidate@example.invalid",
      location: "Test Town",
      practicalTasks_domestic_worker: ["household_cleaning", "laundry", "ironing"],
      personalQualities: ["punctual"],
      skillSuggestions_domestic_worker: ["cleaning", "laundry", "ironing"],
      skills_1: "Household organisation",
      skills_2: "Safe use of cleaning products",
      languages_1: "Shona — fluent",
      languages_2: "English — conversational",
      availability: "Available immediately",
    });
    const cv = candidateFactsToPdfData(facts);

    expect(facts.candidate.fullName).toBe("Alex Test Candidate");
    expect(facts.goal.targetRole).toBe("Domestic Worker");
    expect(cv.phone).toBe("0770000000");
    expect(cv.location).toBe("Test Town");
    expect(cv.practicalSkills).toContain("Household cleaning");
    expect(cv.practicalSkills).toContain("Laundry");
    expect(cv.skills).toContain("Household organisation");
    expect(cv.languages).toContain("English — conversational");
    expect(cv.objective.toLowerCase()).toContain("domestic worker");
    expect(cv.objective).toContain("household cleaning, laundry and ironing");
    expect(cv.availability).toBe("Available immediately");
  });

  it("unwraps a WhatsApp Flow response whose fields are nested under data", () => {
    const facts = candidateFactsFromFlowPayload({
      screen: "REVIEW",
      data: { targetRoleId: "cashier", targetRole: "Cashier", fullName: "Alex Test Candidate" },
    });
    expect(facts.candidate.fullName).toBe("Alex Test Candidate");
    expect(facts.goal.targetRole).toBe("Cashier");
  });

  it("keeps domestic practical abilities separate from work history", () => {
    const facts = cleanCandidateFacts({
      goal: { targetRoleId: "domestic_worker", targetRole: "Domestic worker" },
      practicalTasks: ["laundry", "ironing"],
      workExperience: [],
    });
    const cv = candidateFactsToPdfData(facts);
    expect(cv.jobs).toEqual([]);
    expect(cv.practicalSkills).toContain("Laundry");
    expect(cv.practicalSkills).toContain("Ironing");
    expect(cv.objective.toLowerCase()).toContain("domestic worker");
  });

  it("places an attachment student's studies before work and preserves year-only dates", () => {
    const facts = cleanCandidateFacts({
      goal: { applicationType: "industrial_attachment", targetRoleId: "accounting", targetRole: "Accounting attachment" },
      education: [{ title: "Accounting", institution: "College", status: "current", startYear: "2024", coursework: "Financial accounting" }],
      workExperience: [],
    });
    const cv = candidateFactsToPdfData(facts);
    expect(cv.sectionOrder.indexOf("education")).toBeLessThan(cv.sectionOrder.indexOf("experience"));
    expect(cv.education).toContain("2024");
    expect(cv.education).toContain("Coursework: Financial accounting");
    expect(cv.education).not.toContain("NaN");
  });

  it("includes both education and casual work when supplied", () => {
    const facts = cleanCandidateFacts({
      goal: { targetRoleId: "shop_assistant", targetRole: "Shop assistant" },
      education: [{ title: "O Level", status: "incomplete", institution: "School" }],
      experienceTypes: ["casual"],
      workExperience: [{ role: "Shop helper", employer: "Family shop", tasks: ["customer_help"] }],
    });
    const cv = candidateFactsToPdfData(facts);
    expect(cv.jobs[0].heading).toContain("Shop helper");
    expect(cv.jobs[0].duties).toContain("Helped customers.");
    expect(cv.education).toContain("Attended, not completed");
  });

  it("keeps manual writing and only the task selections still present", () => {
    const facts = cleanCandidateFacts({
      goal: { targetRoleId: "cleaner", targetRole: "Cleaner" },
      workExperience: [{ role: "Cleaner", tasks: ["cleaning"], achievement: "Kept assigned rooms tidy", achievementMode: "manual" }],
      writingPreferences: { objectiveMode: "manual", objectiveText: "My own objective", profileMode: "manual", profileText: "My own profile" },
    });
    const cv = candidateFactsToPdfData(facts);
    expect(cv.objective).toBe("My own objective");
    expect(cv.profile).toBe("My own profile");
    expect(cv.jobs[0].duties).toContain("Carried out cleaning tasks.");
    expect(cv.jobs[0].duties.join(" ")).not.toContain("laundry");
    expect(cv.jobs[0].result).toBe("Kept assigned rooms tidy");
  });

  it("uses the template fallback when AI is unavailable", async () => {
    const oldKey = process.env.GEMINI_API_KEY;
    const oldEnabled = process.env.GEMINI_CV_POLISH_ENABLED;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_CV_POLISH_ENABLED;
    try {
      const facts = cleanCandidateFacts({ goal: { targetRoleId: "cashier", targetRole: "Cashier" }, writingPreferences: { aiConsent: true } });
      const cv = await writeCandidateCv(facts);
      expect(cv.objective.toLowerCase()).toContain("cashier");
      expect(cv.profile).toBe("");
    } finally {
      if (oldKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = oldKey;
      if (oldEnabled === undefined) delete process.env.GEMINI_CV_POLISH_ENABLED; else process.env.GEMINI_CV_POLISH_ENABLED = oldEnabled;
    }
  });

  it("renders selectable, multi-page PDF text with accented names and valid dates", async () => {
    const facts = cleanCandidateFacts({
      goal: { targetRoleId: "general_hand", targetRole: "General hand" },
      candidate: { fullName: "Alex Ṋdhlovu", phone: "+263771234567" },
      workExperience: [{ role: "General hand", employer: "Example employer", startDate: "2022", tasks: ["loading_unloading"] }],
      education: [{ title: "O Level", institution: "Example school", startYear: "2018" }],
      practicalTasks: ["manual_assistance"],
      writingPreferences: { objectiveMode: "write_for_me" },
    });
    const pdfData = candidateFactsToPdfData(facts);
    pdfData.jobs[0].duties = Array.from({ length: 100 }, (_, index) => `- Confirmed task ${index + 1} with clear, readable details`);
    const bytes = buildCvPdf(pdfData);
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    const pdf = await getDocument({ data: Uint8Array.from(bytes), useSystemFonts: false }).promise;
    try {
      expect(pdf.numPages).toBeGreaterThan(1);
      const first = await (await pdf.getPage(1)).getTextContent();
      const text = first.items.map((item) => item.str).join(" ");
      expect(text).toContain("Alex Ṋdhlovu");
      expect(text).toContain("2022");
      expect(text).not.toContain("NaN");
    } finally {
      await pdf.destroy();
    }
  });
});
