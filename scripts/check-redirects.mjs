// node scripts/check-redirects.mjs <base-url> (prova os 301 das PT)
import { readFileSync } from "node:fs";

const usage = "usage: node scripts/check-redirects.mjs <base-url>";
if (["--help", "-h"].includes(process.argv[2])) {
  console.log(usage);
  process.exit(0);
}
const base = process.argv[2]?.replace(/\/+$/, "");
if (!base) {
  console.error(usage);
  process.exit(2);
}
const { redirects = [], rewrites = [] } = JSON.parse(
  readFileSync("vercel.json", "utf8"),
);
// On a host named by `has` its own rules win; elsewhere (preview) the global ones.
const { hostname } = new URL(base);
const hostRules = redirects.filter((rule) =>
  rule.has?.some((h) => h.type === "host" && h.value === hostname),
);
const hostSlugs = hostRules.filter((rule) => !rule.source.includes(":"));
const oldHost = hostSlugs.length > 0;
const slugs = oldHost ? hostSlugs : redirects.filter((rule) => !rule.has);
if (!slugs.length) throw new Error("no redirects in vercel.json");
const head = async (path) =>
  fetch(new URL(path, `${base}/`), { method: "HEAD", redirect: "manual" });
let err = 0;
const fail = (message) => {
  console.log(`FAIL ${message}`);
  err++;
};
const checkRedirect = async (source, status, destination) => {
  const first = await head(source),
    location = first.headers.get("location");
  if (first.status !== status) {
    fail(`${source}: ${first.status} (not ${status})`);
  }
  if (location !== destination) {
    fail(`${source}: wants ${destination}, got ${location}`);
  }
  const second = await head(destination),
    type = second.headers.get("content-type") ?? "";
  if (second.status !== 200) {
    fail(`${destination}: ${second.status}`);
  }
  if (!type.startsWith("text/html")) {
    fail(`${destination}: type ${type}`);
  }
};
for (const rule of slugs) {
  await checkRedirect(rule.source, 301, rule.destination);
}
if (!rewrites.some((r) => r.source === "/pt")) {
  fail("no rewrite for /pt");
}
if (oldHost) {
  const generic = hostRules.find((rule) => rule.source.startsWith("/:path("));
  if (generic) {
    await checkRedirect("/pt", 308, generic.destination.replace(":path", "pt"));
  } else {
    fail("no generic redirect for the old host");
  }
} else {
  const home = await head("/pt");
  if (home.status !== 200) {
    fail(`/pt: ${home.status}`);
  }
}
if (err) process.exit(1);
