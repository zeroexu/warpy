import type { Page } from "@playwright/test";

// Selectores estables de la superficie del terminal (`CONVENTIONS/e2e-web.md` §3).

export function terminalPane(page: Page, t: (key: string) => string) {
  return {
    panel: page.getByRole("region", { name: t("terminal.panel.label") }),
    input: page.getByRole("textbox", { name: t("terminal.input.label") }),
    output: page.getByRole("log", { name: t("terminal.output.label") }),
    resizer: page.getByRole("separator", { name: t("terminal.resize.label") }),
  };
}
