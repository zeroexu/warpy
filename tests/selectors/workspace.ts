import type { Page } from "@playwright/test";

// Selectores estables de la superficie de pestañas y panes (`CONVENTIONS/e2e-web.md` §3).

export function workspace(page: Page, t: (key: string) => string) {
  return {
    tablist: page.getByRole("tablist", { name: t("app.tabs.label") }),
    tabs: page.getByRole("tab"),
    newTab: page.getByRole("button", { name: t("app.tabs.new") }),
    closeTab: page.getByRole("button", { name: t("app.tabs.close") }),
    closePane: page.getByRole("button", { name: t("terminal.pane.close") }),
    splitRight: page.getByRole("button", { name: t("terminal.split.horizontal") }),
    splitDown: page.getByRole("button", { name: t("terminal.split.vertical") }),
    panels: page.locator(".terminal-pane"),
    outputs: page.getByRole("log", { name: t("terminal.output.label") }),
    inputs: page.getByRole("textbox", { name: t("terminal.input.label") }),
    splitHandles: page.getByRole("separator", { name: t("terminal.split.label") }),
    paneResizers: page.getByRole("separator", { name: t("terminal.resize.label") }),
    error: page.getByRole("alert"),
  };
}
