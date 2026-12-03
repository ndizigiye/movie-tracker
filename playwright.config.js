import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests. They run against the deployed site unless BASE_URL points
 * somewhere else (for example http://localhost:3000 with `npm run dev` running).
 *
 * Supabase is replaced by an in-browser fake (see e2e/fixtures.js), so the tests
 * need no account and never write to the real database. The app's own /api/*
 * routes, and the TMDB catalogue behind them, are the real thing.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: process.env.BASE_URL ?? "https://movie-tracker-murex-chi.vercel.app",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
