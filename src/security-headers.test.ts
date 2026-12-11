import { describe, expect, it } from "vitest";
import { pageHeaders } from "./security-headers";

describe("page CSP", () => {
  const csp = pageHeaders["Content-Security-Policy"] ?? "";

  it("never allows eval or inline script", () => {
    expect(csp).not.toMatch(/'unsafe-eval'|'unsafe-inline'/);
  });

  it("denies framing, plugins and form posts", () => {
    for (const directive of [
      "frame-ancestors 'none'",
      "object-src 'none'",
      "form-action 'none'",
      "base-uri 'none'",
    ]) {
      expect(csp).toContain(directive);
    }
  });
});

describe("vercel.json sync", () => {
  // Runs in Node (vitest), so the builtin import is fine; the file lives in src/
  // only to sit next to the headers it guards.
  it("vercel.json catch-all block contains every header from pageHeaders", async () => {
    // biome-ignore lint/correctness/noNodejsModules: test-only, never bundled
    const { readFileSync } = await import("node:fs");
    // biome-ignore lint/correctness/noNodejsModules: test-only, never bundled
    const { fileURLToPath } = await import("node:url");
    const root = fileURLToPath(new URL("../", import.meta.url));
    const vercel = JSON.parse(readFileSync(`${root}vercel.json`, "utf8")) as {
      headers: Array<{
        source: string;
        headers: Array<{ key: string; value: string }>;
      }>;
    };
    const catchAll =
      vercel.headers.find((b) => b.source === "/(.*)")?.headers ?? [];
    const vercelKeys = new Set(catchAll.map((h) => h.key));
    for (const key of Object.keys(pageHeaders)) {
      expect(vercelKeys, `Missing in vercel.json: ${key}`).toContain(key);
    }
  });
});
