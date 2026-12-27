// biome-ignore lint/correctness/noNodejsModules: test-only, never bundled
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const OLD_HOST = "open-svgify.vercel.app";
const NEW_ORIGIN = "https://svgify.mcpic.app";

const read = (file: string): string =>
  readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

const { redirects } = JSON.parse(read("vercel.json")) as {
  redirects: Array<{
    source: string;
    destination: string;
    has?: Array<{ type: string; value: string }>;
    permanent?: boolean;
    statusCode?: number;
  }>;
};

// First matching rule wins, as on Vercel. Covers only the two source shapes used
// in vercel.json: a literal path, or a single `/:path(<regex>)`.
const redirect = (host: string, url: string) => {
  const { pathname, search } = new URL(url, `https://${host}`);
  for (const rule of redirects) {
    if (rule.has?.some((h) => h.type === "host" && h.value !== host)) {
      continue;
    }
    const pattern = rule.source.replace(/^\/:path\((.*)\)$/, "/($1)");
    const match = new RegExp(`^${pattern}$`).exec(pathname);
    if (match) {
      return {
        status: rule.permanent ? 308 : rule.statusCode,
        location: rule.destination.replace(":path", match[1] ?? "") + search,
      };
    }
  }
  return;
};

const sitemap = [
  ...read("public/sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g),
].map((m) => new URL(m[1] ?? "").pathname);

describe("open-svgify.vercel.app moved to svgify.mcpic.app", () => {
  it("covers the 12 sitemap URLs", () => {
    expect(sitemap).toHaveLength(12);
  });

  it.each(sitemap)("308s %s to the same path and query", (path) => {
    expect(redirect(OLD_HOST, `${path}?a=1&b=2`)).toEqual({
      status: 308,
      location: `${NEW_ORIGIN}${path}?a=1&b=2`,
    });
  });

  it("308s paths outside the sitemap", () => {
    for (const path of ["/robots.txt", "/assets/a.js", "/pt/", "/nope"]) {
      expect(redirect(OLD_HOST, path)?.location).toBe(`${NEW_ORIGIN}${path}`);
    }
  });

  it.each([
    "converta-logo-pra-svg",
    "verificar-privacidade",
    "converter-png-para-svg",
    "transformar-imagem-em-svg",
  ])("301s the old Portuguese slug %s straight to the new host", (slug) => {
    expect(redirect(OLD_HOST, `/${slug}`)).toEqual({
      status: 301,
      location: `${NEW_ORIGIN}/pt/${slug}`,
    });
  });

  it("leaves Search Console verification files on the old host", () => {
    expect(redirect(OLD_HOST, "/google1a2b3c.html")).toBeUndefined();
  });

  it("does not redirect previews", () => {
    for (const path of sitemap) {
      expect(redirect("svgify-abc123.vercel.app", path)).toBeUndefined();
    }
  });
});
