import crypto from "node:crypto";

export const ALLOWED_EXTENSIONS = [
  "pdf",
  "jpg",
  "jpeg",
  "png",
  "docx",
  "xlsx",
  "pptx",
] as const;

export type AllowedExtension = (typeof ALLOWED_EXTENSIONS)[number];

export const EXTENSION_MIME_MAP: Record<AllowedExtension, string[]> = {
  pdf: ["application/pdf"],
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
  png: ["image/png"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/zip",
  ],
  xlsx: [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/zip",
  ],
  pptx: [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/zip",
  ],
};

export function getMaxFileBytes(): number {
  const raw = Number(process.env.STORAGE_MAX_FILE_BYTES ?? 20 * 1024 * 1024);
  return Number.isFinite(raw) && raw > 0 ? raw : 20 * 1024 * 1024;
}

export function verifyMagicBytes(ext: AllowedExtension, buffer: Buffer): boolean {
  if (buffer.length < 4) return false;

  if (ext === "pdf") {
    return buffer.subarray(0, 4).toString("ascii") === "%PDF";
  }
  if (ext === "jpg" || ext === "jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === "png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  // DOCX, XLSX, PPTX são contêineres OOXML baseados em ZIP (PK\x03\x04)
  if (ext === "docx" || ext === "xlsx" || ext === "pptx") {
    return (
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04
    );
  }
  return false;
}

export function validateUploadBuffer(params: {
  filename: string;
  mimeType: string;
  buffer: Buffer;
}): { ok: true; extension: AllowedExtension; mimeType: string; sha256: string } | { ok: false; error: string } {
  const { filename, mimeType, buffer } = params;
  const maxBytes = getMaxFileBytes();

  if (buffer.length === 0) {
    return { ok: false, error: "O arquivo enviado está vazio." };
  }
  if (buffer.length > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(0);
    return {
      ok: false,
      error: `O arquivo excede o limite máximo permitido de ${maxMb} MB por envio.`,
    };
  }

  const ext = filename.split(".").pop()?.toLowerCase() as AllowedExtension | undefined;
  if (!ext || !ALLOWED_EXTENSIONS.includes(ext)) {
    return {
      ok: false,
      error: "Formato não permitido. Aceitos apenas: PDF, JPG, JPEG, PNG, DOCX, XLSX e PPTX.",
    };
  }

  const allowedMimes = EXTENSION_MIME_MAP[ext];
  if (mimeType && !allowedMimes.includes(mimeType)) {
    return {
      ok: false,
      error: `Tipo MIME (${mimeType}) incompatível com a extensão .${ext}.`,
    };
  }

  if (!verifyMagicBytes(ext, buffer)) {
    return {
      ok: false,
      error: "Assinatura binária do arquivo não corresponde ao formato declarado.",
    };
  }

  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  return {
    ok: true,
    extension: ext,
    mimeType: allowedMimes[0],
    sha256,
  };
}
