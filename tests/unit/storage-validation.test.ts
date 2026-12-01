import { describe, expect, it } from "vitest";
import {
  validateUploadBuffer,
  validateUploadMetadata,
} from "../../src/lib/storage/validation";

describe("Validação segura de uploads", () => {
  it("aceita PDF válido com assinatura %PDF", () => {
    const buffer = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj", "ascii");
    const result = validateUploadBuffer({
      filename: "artigo-cead.pdf",
      mimeType: "application/pdf",
      buffer,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.extension).toBe("pdf");
      expect(result.sha256).toHaveLength(64);
    }
  });

  it("rejeita arquivo HTML disfarçado com extensão .pdf (magic bytes inválidos)", () => {
    const spoofed = Buffer.from("<script>alert(1)</script>", "utf8");
    const result = validateUploadBuffer({
      filename: "malicioso.pdf",
      mimeType: "application/pdf",
      buffer: spoofed,
    });
    expect(result.ok).toBe(false);
  });

  it("rejeita extensão não permitida (.exe / .svg)", () => {
    const buffer = Buffer.from("MZ\x90\x00", "binary");
    const exeRes = validateUploadBuffer({
      filename: "programa.exe",
      mimeType: "application/octet-stream",
      buffer,
    });
    expect(exeRes.ok).toBe(false);

    const svgRes = validateUploadBuffer({
      filename: "vetor.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from("<svg></svg>", "utf8"),
    });
    expect(svgRes.ok).toBe(false);
  });

  it("aceita PNG e DOCX válidos", () => {
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const pngRes = validateUploadBuffer({
      filename: "foto.png",
      mimeType: "image/png",
      buffer: pngBuf,
    });
    expect(pngRes.ok).toBe(true);

    const docxBuf = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    const docxRes = validateUploadBuffer({
      filename: "relatorio.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: docxBuf,
    });
    expect(docxRes.ok).toBe(true);
  });

  it("valida metadados de upload assinado e normaliza variações de MIME", () => {
    const pdfMeta = validateUploadMetadata({
      filename: "tese.PDF",
      mimeType: "application/octet-stream",
      sizeBytes: 8 * 1024 * 1024,
    });
    expect(pdfMeta.ok).toBe(true);
    if (pdfMeta.ok) {
      expect(pdfMeta.extension).toBe("pdf");
      expect(pdfMeta.mimeType).toBe("application/pdf");
    }

    const tooLarge = validateUploadMetadata({
      filename: "pesado.pdf",
      mimeType: "application/pdf",
      sizeBytes: 25 * 1024 * 1024,
    });
    expect(tooLarge.ok).toBe(false);
  });
});
