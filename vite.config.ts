import { defineConfig } from "vitest/config";
import { pageHeaders } from "./security-headers.ts";

export default defineConfig({
  // Playwright runs against `vite preview`, so e2e tests run under the real CSP.
  preview: { headers: { ...pageHeaders } },
  build: { license: { fileName: "licenses.md" } },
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
