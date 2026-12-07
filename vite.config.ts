import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { pageHeaders } from "./security-headers.ts";

const page = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  // Playwright runs against `vite preview`, so e2e tests run under the real CSP.
  preview: { headers: { ...pageHeaders } },
  build: {
    license: { fileName: "licenses.md" },
    rollupOptions: {
      input: {
        index: page("index.html"),
        "png-to-svg": page("png-to-svg/index.html"),
        "vectorize-logo": page("vectorize-logo/index.html"),
        "svg-converter": page("svg-converter/index.html"),
        "image-to-svg": page("image-to-svg/index.html"),
        "vs-pngtosvg": page("vs/pngtosvg/index.html"),
        "converta-logo-pra-svg": page("converta-logo-pra-svg/index.html"),
      },
    },
  },
  test: {
    include: ["src/**/*.test.ts", "*.test.ts"],
    passWithNoTests: true,
    coverage: {
      provider: "v8",
      // Thresholds apply only where a number means something. A project-wide number rewards testing easy code.
      include: ["src/core/**"],
      exclude: ["**/*.test.ts"],
      thresholds: { lines: 90, functions: 90, statements: 90, branches: 85 },
    },
  },
});
