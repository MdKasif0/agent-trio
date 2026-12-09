import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    // Component tests opt into jsdom with a `@vitest-environment jsdom` comment.
    setupFiles: ["./src/test/setup-dom.ts"],
    coverage: {
      provider: "v8",
      include: ["src/lib/**", "src/hooks/**", "src/components/**", "src/app/api/**"],
      // Visual-only effects (custom cursor, DOM confetti) are covered by the browser check, not unit tests.
      exclude: ["**/*.test.*", "src/components/PremiumCursor.tsx", "src/lib/confetti.ts"],
      reporter: ["text-summary", "text"],
      // CI fails if coverage drops below today's level.
      thresholds: { statements: 78, branches: 60, functions: 75, lines: 80 },
    },
  },
});
