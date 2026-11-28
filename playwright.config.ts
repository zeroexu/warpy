import { defineConfig, devices } from "@playwright/test";

// Config base de journeys. Contrato en JOURNEYS.md y CONVENTIONS/e2e-web.md.
// Ajustar: BASE_URL, comando de servidor efímero y variables de entorno de test.

const PORT = Number(process.env.JOURNEY_PORT ?? 4310);
const BASE_URL = process.env.JOURNEY_BASE_URL ?? `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "./tests/journeys",
  outputDir: "artifacts/journeys",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [
    ["list"],
    ["json", { outputFile: "artifacts/journeys/report.json" }],
    ["html", { outputFolder: "artifacts/journey-report", open: "never" }],
  ],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    locale: "en-US",
    timezoneId: "UTC",
    reducedMotion: "reduce",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    // Instancia efímera: base de datos y storage temporales, red externa desactivada.
    // Host explícito: en CI `localhost` puede resolver a ::1 y Playwright sondea 127.0.0.1.
    command:
      process.env.JOURNEY_SERVER_CMD ??
      "npm run dev -- --port 4310 --strictPort --host 127.0.0.1",
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    stdout: "pipe",
    stderr: "pipe",
    env: {
      NODE_ENV: "test",
      APP_ENV: "test",
      PORT: String(PORT),
      DATABASE_URL: process.env.JOURNEY_DATABASE_URL ?? "test://ephemeral",
      EXTERNAL_NETWORK: "disabled",
      VITE_IPC: "fake",
    },
  },
});
