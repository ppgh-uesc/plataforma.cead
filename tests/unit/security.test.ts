import { describe, expect, it } from "vitest";
import {
  assertSafePublicHttpsUrl,
  sanitizeContentDispositionFilename,
} from "@/lib/security/url-guard";
import { checkRateLimit } from "@/lib/security/rate-limit";

describe("Security Guards", () => {
  it("allows valid public HTTPS URLs", () => {
    const parsed = assertSafePublicHttpsUrl(
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a9/Example.jpg"
    );
    expect(parsed.hostname).toBe("upload.wikimedia.org");
  });

  it("blocks SSRF private, loopback, metadata, and non-HTTPS URLs", () => {
    expect(() => assertSafePublicHttpsUrl("http://upload.wikimedia.org/img.jpg")).toThrow();
    expect(() => assertSafePublicHttpsUrl("https://127.0.0.1/secret")).toThrow();
    expect(() => assertSafePublicHttpsUrl("https://localhost:3000/api")).toThrow();
    expect(() => assertSafePublicHttpsUrl("https://169.254.169.254/latest/meta-data")).toThrow();
    expect(() => assertSafePublicHttpsUrl("https://10.0.0.1/internal")).toThrow();
    expect(() => assertSafePublicHttpsUrl("https://192.168.1.10/admin")).toThrow();
    expect(() => assertSafePublicHttpsUrl("https://172.16.0.5/internal")).toThrow();
    expect(() => assertSafePublicHttpsUrl("https://user:pass@example.com/a.pdf")).toThrow();
  });

  it("sanitizes Content-Disposition filenames against header injection and traversal", () => {
    expect(sanitizeContentDispositionFilename('ata\r\nSet-Cookie: evil=1"test.pdf')).not.toMatch(
      /[\r\n"]/
    );
    expect(sanitizeContentDispositionFilename("../../etc/passwd")).toBe("passwd");
    expect(sanitizeContentDispositionFilename("...", "fallback.pdf")).toBe("...");
    expect(sanitizeContentDispositionFilename("..", "fallback.pdf")).toBe("fallback.pdf");
  });

  it("enforces rate limit hits within window via fallback limiter", async () => {
    const id = `test-${Date.now()}`;
    const first = await checkRateLimit({
      scope: "unit-test",
      identifier: id,
      maxHits: 2,
      windowSeconds: 30,
    });
    const second = await checkRateLimit({
      scope: "unit-test",
      identifier: id,
      maxHits: 2,
      windowSeconds: 30,
    });
    const third = await checkRateLimit({
      scope: "unit-test",
      identifier: id,
      maxHits: 2,
      windowSeconds: 30,
    });

    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(true);
    expect(third.allowed).toBe(false);
  });
});
