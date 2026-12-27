// biome-ignore lint/correctness/noNodejsModules: test-only, never bundled
import { execFile } from "node:child_process";
// biome-ignore lint/correctness/noNodejsModules: test-only, never bundled
import { createServer } from "node:http";
import { describe, expect, it } from "vitest";

// Answers like a preview: the PT 301s apply, the old-host redirect does not.
const run = async (slugs: boolean): Promise<{ code: number; out: string }> => {
  const server = createServer((request, response) => {
    const path = request.url ?? "";
    if (path === "/pt" || path.startsWith("/pt/")) {
      response.writeHead(200, { "content-type": "text/html" });
    } else if (slugs && /^\/[a-z-]+$/.test(path)) {
      response.writeHead(301, { location: `/pt${path}` });
    } else {
      response.writeHead(404);
    }
    response.end();
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  const port = typeof address === "object" ? address?.port : 0;
  const result = await new Promise<{ code: number; out: string }>((done) => {
    execFile(
      "node",
      ["scripts/check-redirects.mjs", `http://127.0.0.1:${port}`],
      (error, stdout, stderr) =>
        done({ code: error ? Number(error.code) : 0, out: stdout + stderr }),
    );
  });
  server.close();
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
});
