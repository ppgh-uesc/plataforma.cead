import { describe, expect, it } from "vitest";
import { formatBytes, sanitizeFilename, slugify } from "../../src/lib/utils";

describe("Utilitários institucionais PT-BR", () => {
  it("gera slugs limpos sem acentuação", () => {
    expect(slugify("História do Atlântico e Diásporas")).toBe(
      "historia-do-atlantico-e-diasporas"
    );
  });

  it("sanitiza nomes de arquivos contra path traversal", () => {
    expect(sanitizeFilename("../../meu arquivo (final).pdf")).toBe(
      ".._.._meu_arquivo_final_.pdf"
    );
  });

  it("formata bytes legivelmente", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1024 * 1024)).toBe("1.0 MB");
  });
});
