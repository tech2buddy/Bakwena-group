import { NextResponse } from "next/server";
import { UPLOADS, applicationStatus } from "@/lib/config";
import { DOCUMENTS } from "@/lib/form-definition";
import { PREVIEW_MESSAGE, isPreviewOnly, saveUpload } from "@/lib/store";

/** Checks the real file type from its first bytes, so a renamed file cannot pass as a PDF or image. */
function sniff(bytes: Uint8Array): string | null {
  const b = bytes;
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return "application/pdf"; // %PDF
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  return null;
}

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  if (applicationStatus(new Date()) !== "open") return fail("Applications are closed.", 403);
  if (isPreviewOnly()) return fail(PREVIEW_MESSAGE, 503);

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > UPLOADS.maxBytes + 64 * 1024) return fail("This file is larger than 5 MB. Please upload a smaller file.", 413);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("The upload could not be read. Please try again.");
  }

  const document = String(form.get("document") ?? "");
  if (!DOCUMENTS.some((d) => d.key === document)) return fail("Unknown document type.");

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Please choose a file.");
  if (file.size > UPLOADS.maxBytes) return fail("This file is larger than 5 MB. Please upload a smaller file.", 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const contentType = sniff(bytes);
  if (!contentType) return fail("Please upload a PDF, JPG or PNG file.", 415);

  try {
    const saved = await saveUpload({
      bytes,
      contentType,
      ext: UPLOADS.types[contentType],
      document,
      originalName: file.name,
    });
    return NextResponse.json({ id: saved.id });
  } catch (e) {
    console.error("[upload]", e);
    return fail("We could not save your file. Please try again.", 500);
  }
}
