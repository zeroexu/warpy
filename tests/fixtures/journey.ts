import { test as base, expect, type Page } from "@playwright/test";

import en from "../../src/i18n/locales/en.json" with { type: "json" };
import es from "../../src/i18n/locales/es.json" with { type: "json" };

// Fixture de invariantes (O2). Todo journey hereda estos checks sin escribirlos.
// Contrato: JOURNEYS.md §5.

type JourneyOptions = {
  allowConsoleErrors?: RegExp[];
  allowFailedRequests?: RegExp[];
  t: (key: string) => string;
};

const isAllowed = (text: string, patterns: RegExp[] = []) =>
  patterns.some((p) => p.test(text));

function resolveKey(source: unknown, key: string): string {
  const value = key
    .split(".")
    .reduce<unknown>(
      (current, part) =>
        typeof current === "object" && current !== null
          ? (current as Record<string, unknown>)[part]
          : undefined,
      source,
    );
  return typeof value === "string" ? value : key;
}

export const test = base.extend<JourneyOptions>({
  allowConsoleErrors: [[], { option: true }],
  allowFailedRequests: [[], { option: true }],
  // Playwright exige destructuring como primer argumento del fixture.
  // Los selectores se resuelven en el idioma del contexto del test (`test.use({ locale })`),
  // igual que los detecta la app por `navigator.language`.
  t: async ({ locale }, use) => {
    const lang = (locale ?? "en").split("-")[0];
    const source = lang === "es" ? es : en;
    await use((key: string) => resolveKey(source, key));
  },

  page: async ({ page, allowConsoleErrors, allowFailedRequests }, use, testInfo) => {
    const consoleErrors: string[] = [];
    const failedRequests: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));
    page.on("response", (res) => {
      if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
    });

    await use(page);

    const unexpectedConsole = consoleErrors.filter(
      (e) => !isAllowed(e, allowConsoleErrors),
    );
    const unexpectedRequests = failedRequests.filter(
      (r) => !isAllowed(r, allowFailedRequests),
    );

    if (unexpectedConsole.length || unexpectedRequests.length) {
      await testInfo.attach("console.log", {
        body: consoleErrors.join("\n"),
        contentType: "text/plain",
      });
      await testInfo.attach("network.log", {
        body: failedRequests.join("\n"),
        contentType: "text/plain",
      });
    }

    expect(unexpectedConsole, "errores de consola no declarados").toEqual([]);
    expect(unexpectedRequests, "peticiones fallidas no declaradas").toEqual([]);
  },
});

export { expect };

export async function gotoReady(page: Page, path = "/") {
  await page.goto(path);
  // Esperar estado interactivo, no networkidle.
  await page.waitForLoadState("domcontentloaded");
}
