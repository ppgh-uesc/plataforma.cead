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
  pdf: [
    "application/pdf",
    "application/x-pdf",
    "application/acrobat",
    "applications/vnd.pdf",
    "application/octet-stream",
  ],
  jpg: ["image/jpeg", "image/pjpeg", "image/jpg", "application/octet-stream"],
  jpeg: ["image/jpeg", "image/pjpeg", "image/jpg", "application/octet-stream"],
  png: ["image/png", "image/x-png", "application/octet-stream"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/zip",
    "application/octet-stream",
  ],
  xlsx: [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/zip",
    "application/octet-stream",
  ],
  pptx: [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/zip",
    "application/octet-stream",
  ],
};

export const CANONICAL_MIME_MAP: Record<AllowedExtension, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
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

export function validateUploadMetadata(params: {
  filename: string;
  mimeType: string;
  sizeBytes: number;
}):
  | { ok: true; extension: AllowedExtension; mimeType: string }
  | { ok: false; error: string } {
  const { filename, mimeType, sizeBytes } = params;
  const maxBytes = getMaxFileBytes();

  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: "O arquivo enviado está vazio." };
  }
  if (sizeBytes > maxBytes) {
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

  const normalizedMime = mimeType.trim().toLowerCase();
  const allowedMimes = EXTENSION_MIME_MAP[ext];
  if (normalizedMime && !allowedMimes.includes(normalizedMime)) {
    return {
      ok: false,
      error: `Tipo MIME (${mimeType}) incompatível com a extensão .${ext}.`,
    };
  }

  return {
    ok: true,
    extension: ext,
    mimeType: CANONICAL_MIME_MAP[ext],
  };
}

export function validateUploadBuffer(params: {
  filename: string;
  mimeType: string;
  buffer: Buffer;
}): { ok: true; extension: AllowedExtension; mimeType: string; sha256: string } | { ok: false; error: string } {
  const metaCheck = validateUploadMetadata({
    filename: params.filename,
    mimeType: params.mimeType,
    sizeBytes: params.buffer.length,
  });

  if (!metaCheck.ok) {
    return metaCheck;
  }

  if (!verifyMagicBytes(metaCheck.extension, params.buffer)) {
    return {
      ok: false,
      error: "Assinatura binária do arquivo não corresponde ao formato declarado.",
    };
  }

  const sha256 = crypto.createHash("sha256").update(params.buffer).digest("hex");
  return {
    ok: true,
    extension: metaCheck.extension,
    mimeType: metaCheck.mimeType,
    sha256,
  };
}
