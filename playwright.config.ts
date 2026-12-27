import { defineConfig, devices } from "@playwright/test";

const phone = ["motion.spec.ts", "features.spec.ts", "tours.spec.ts", "spots.spec.ts", "looks.spec.ts", "flow.spec.ts", "solo.spec.ts", "settings.spec.ts", "actions.spec.ts", "open.spec.ts", "camera.spec.ts"];

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  // Motion tests need steady frames, so leave some cores free.
  workers: process.env.CI ? 2 : 5,
  retries: process.env.CI ? 2 : 0,
  use: { baseURL: "http://localhost:5199" },
  webServer: [
    { command: "pnpm dev", url: "http://localhost:5199", reuseExistingServer: true },
    // The examples run against the built package. Run `pnpm build:examples` first.
    { command: "pnpm --filter example-next start", url: "http://localhost:5301", reuseExistingServer: true },
    { command: "pnpm --filter site start", url: "http://localhost:5401", reuseExistingServer: true },
    { command: "pnpm --filter example-svelte start", url: "http://localhost:5304", reuseExistingServer: true },
    { command: "pnpm --filter example-vue start", url: "http://localhost:5303", reuseExistingServer: true },
    { command: "pnpm --filter example-vite start", url: "http://localhost:5302", reuseExistingServer: true },
  ],
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "firefox", use: devices["Desktop Firefox"] },
    { name: "webkit", use: devices["Desktop Safari"] },
    { name: "iphone", use: devices["iPhone 15"], testMatch: phone },
    { name: "android", use: devices["Pixel 7"], testMatch: phone },
  ],
});
