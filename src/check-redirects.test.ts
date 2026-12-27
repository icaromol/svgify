// biome-ignore lint/correctness/noNodejsModules: test-only, never bundled
import { execFile } from "node:child_process";
// biome-ignore lint/correctness/noNodejsModules: test-only, never bundled
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
// biome-ignore lint/correctness/noNodejsModules: test-only, never bundled
import { createServer, type RequestListener, type Server } from "node:http";
// biome-ignore lint/correctness/noNodejsModules: test-only, never bundled
import { tmpdir } from "node:os";
// biome-ignore lint/correctness/noNodejsModules: test-only, never bundled
import { join } from "node:path";
// biome-ignore lint/correctness/noNodejsModules: test-only, never bundled
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const script = fileURLToPath(
  new URL("../scripts/check-redirects.mjs", import.meta.url),
);

const listen = async (
  handler: RequestListener,
): Promise<{ server: Server; origin: string }> => {
  const server = createServer(handler);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  const port = typeof address === "object" ? address?.port : 0;
  return { server, origin: `http://127.0.0.1:${port}` };
};

const check = (
  origin: string,
  cwd?: string,
): Promise<{ code: number; out: string }> =>
  new Promise((done) => {
    execFile("node", [script, origin], { cwd }, (error, stdout, stderr) =>
      done({ code: error ? Number(error.code) : 0, out: stdout + stderr }),
    );
  });

const isPt = (path: string): boolean =>
  path === "/pt" || path.startsWith("/pt/");

// Answers like a preview: the PT 301s apply, the old-host redirect does not.
const run = async (slugs: boolean): Promise<{ code: number; out: string }> => {
  const { server, origin } = await listen((request, response) => {
    const path = request.url ?? "";
    if (isPt(path)) {
      response.writeHead(200, { "content-type": "text/html" });
    } else if (slugs && /^\/[a-z-]+$/.test(path)) {
      response.writeHead(301, { location: `/pt${path}` });
    } else {
      response.writeHead(404);
    }
    response.end();
  });
  const result = await check(origin);
  server.close();
  return result;
};

// The real vercel.json with a local server as the old host and another as the new one.
const runOldHost = async (
  hops: 1 | 2,
): Promise<{ code: number; out: string }> => {
  const target = await listen((request, response) => {
    if (isPt(request.url ?? "")) {
      response.writeHead(200, { "content-type": "text/html" });
    } else {
      response.writeHead(404);
    }
    response.end();
  });
  const old = await listen((request, response) => {
    const path = request.url ?? "";
    if (isPt(path)) {
      response.writeHead(308, { location: `${target.origin}${path}` });
    } else {
      const location = hops === 1 ? `${target.origin}/pt${path}` : `/pt${path}`;
      response.writeHead(301, { location });
    }
    response.end();
  });
  const cwd = mkdtempSync(join(tmpdir(), "check-redirects-"));
  writeFileSync(
    join(cwd, "vercel.json"),
    readFileSync(new URL("../vercel.json", import.meta.url), "utf8")
      .replaceAll("open-svgify.vercel.app", "127.0.0.1")
      .replaceAll("https://svgify.mcpic.app", target.origin),
  );
  const result = await check(old.origin, cwd);
  old.server.close();
  target.server.close();
  rmSync(cwd, { recursive: true });
  return result;
};

describe("check:redirects", () => {
  it("passes on a host without the old-host redirect", async () => {
    expect(await run(true)).toEqual({ code: 0, out: "" });
  });

  it("fails when the PT slugs answer 404", async () => {
    const { code, out } = await run(false);
    expect(code).toBe(1);
    expect(out.match(/\(not 301\)/g)).toHaveLength(4);
  });

  it("passes on the old host when each slug is a single hop", async () => {
    expect(await runOldHost(1)).toEqual({ code: 0, out: "" });
  });

  it("fails on the old host when a slug takes 2 hops", async () => {
    const { code, out } = await runOldHost(2);
    expect(code).toBe(1);
    expect(out.match(/wants http\S+, got \/pt\//g)).toHaveLength(4);
  });
});
