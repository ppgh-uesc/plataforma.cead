import { describe, expect, it } from "vitest";
import { getSeedAtlasDocuments, getSeedAtlasPoints } from "../../src/lib/atlas-data";

describe("Integração do Atlas Memória Afro-Brasileira", () => {
  it("carrega todos os 15 pontos georreferenciados do memorial-afro", () => {
    const points = getSeedAtlasPoints();
    expect(points).toHaveLength(15);
    expect(points[0]).toHaveProperty("lat");
    expect(points[0]).toHaveProperty("lon");
    expect(points.some((p) => p.id === "cais-valongo")).toBe(true);
  });

  it("carrega os documentos iniciais do Atlas", () => {
    const docs = getSeedAtlasDocuments();
    expect(docs.length).toBeGreaterThanOrEqual(10);
  });
});
