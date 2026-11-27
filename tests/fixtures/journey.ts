import { test as base, expect, type Page } from "@playwright/test";

// Fixture de invariantes (O2). Todo journey hereda estos checks sin escribirlos.
// Contrato: JOURNEYS.md §5.

type JourneyOptions = {
  allowConsoleErrors?: RegExp[];
  allowFailedRequests?: RegExp[];
};

const isAllowed = (text: string, patterns: RegExp[] = []) =>
  patterns.some((p) => p.test(text));

export const test = base.extend<JourneyOptions>({
  allowConsoleErrors: [[], { option: true }],
  allowFailedRequests: [[], { option: true }],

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
