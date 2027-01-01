import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL: "http://localhost:3000" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    { command: "node e2e/fake-claude.mjs", url: "http://127.0.0.1:54399", reuseExistingServer: true },
    {
      command: "npm run dev",
      url: "http://localhost:3000",
      reuseExistingServer: true,
      env: { ADMIN_EMAILS: "admin@test.dev", ANTHROPIC_BASE_URL: "http://127.0.0.1:54399", ANTHROPIC_API_KEY: "test" },
    },
  ],
});
