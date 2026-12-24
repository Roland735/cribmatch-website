import { buildCvPdf } from "@/lib/cvPdf";
import { demoCvSubmission } from "@/lib/cvDemo";
import { candidateFactsFromFlowPayload, candidateFactsToPdfData } from "@/lib/cvWriting";
import { cvPdfResponse } from "@/lib/cvVersionAccess";
import { CV_TEMPLATES } from "@/lib/cvBuilderConfig";

export const runtime = "nodejs";

export function GET(request) {
  const selected = request ? new URL(request.url).searchParams.get("template") : null;
  const template = CV_TEMPLATES.find(({ id }) => id === selected)?.id || "elegant";
  const data = candidateFactsToPdfData(candidateFactsFromFlowPayload(demoCvSubmission));
  const filename = selected === template ? `CribMatch-Sample-${template}.pdf` : "CribMatch-Sample-Teacher-CV.pdf";
  return cvPdfResponse({ pdf: buildCvPdf({ ...data, template }), filename });
}
