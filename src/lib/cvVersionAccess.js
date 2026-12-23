import { timingSafeEqual } from "node:crypto";

export function cvKeyMatches(stored, supplied) {
  if (typeof stored !== "string" || typeof supplied !== "string" || !supplied) return false;
  const left = Buffer.from(stored);
  const right = Buffer.from(supplied);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function cvPdfBytes(value) {
  return Buffer.isBuffer(value) ? value : Buffer.from(typeof value.value === "function" ? value.value() : value);
}

export function cvPdfResponse(version) {
  const pdf = cvPdfBytes(version.pdf);
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${String(version.filename).replace(/[\r\n"\\]/g, "_")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
