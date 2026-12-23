import { buildCvPdf } from "@/lib/cvPdf";
import { demoCvSubmission } from "@/lib/cvDemo";
import { candidateFactsFromFlowPayload, candidateFactsToPdfData } from "@/lib/cvWriting";
import { cvPdfResponse } from "@/lib/cvVersionAccess";

export const runtime = "nodejs";

export function GET() {
  const data = candidateFactsToPdfData(candidateFactsFromFlowPayload(demoCvSubmission));
  return cvPdfResponse({ pdf: buildCvPdf({ ...data, template: "elegant" }), filename: "CribMatch-Sample-Teacher-CV.pdf" });
}
