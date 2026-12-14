import { expect, gotoReady, test } from "../fixtures/journey";
import { terminalPane } from "../selectors/terminal";

const viewport = (page: import("@playwright/test").Page) => page.locator(".terminal-viewport");

const bottomGap = async (
  panel: import("@playwright/test").Locator,
  host: import("@playwright/test").Locator,
) => {
  const pane = await panel.boundingBox();
  const box = await host.boundingBox();
  expect(pane, "el pane debe tener caja").not.toBeNull();
  expect(box, "el viewport debe tener caja").not.toBeNull();
  return Math.abs(pane!.y + pane!.height - (box!.y + box!.height));
};

test("AC-4: escribir echo hola muestra hola y el panel es enfocable", async ({ page, t }) => {
  await gotoReady(page);
  const ui = terminalPane(page, t);

  await expect(ui.panel).toBeVisible();

  await ui.input.click();
  await expect(ui.input).toBeFocused();

  await page.keyboard.type("echo hola");
  await page.keyboard.press("Enter");

  // El eco de la línea escrita no alcanza: exigimos la línea de salida.
  // `toContainText` con string normaliza whitespace y matchearía "echo hola";
  // el texto crudo conserva los saltos de línea.
  await expect
    .poll(async () => (await ui.output.textContent()) ?? "")
    .toContain("\nhola\n");
  await expect(ui.input).toBeFocused();
});

test("AC-1: la terminal llena su pane y no queda área muerta", async ({ page, t }) => {
  await gotoReady(page);
  const ui = terminalPane(page, t);

  await expect(ui.panel).toBeVisible();
  // El control de altura por pane se retiró: el tamaño lo gobiernan la ventana y los splits.
  await expect(page.locator(".terminal-resizer")).toHaveCount(0);

  // El borde inferior del viewport coincide con el del pane (sin franja vacía debajo).
  expect(await bottomGap(ui.panel, viewport(page))).toBeLessThanOrEqual(2);
});

test("AC-2: al redimensionar la ventana la terminal sigue llenando el pane", async ({
  page,
  t,
}) => {
  await gotoReady(page);
  const ui = terminalPane(page, t);

  await page.setViewportSize({ width: 1000, height: 600 });
  const before = (await viewport(page).boundingBox())?.height ?? 0;

  await page.setViewportSize({ width: 1000, height: 900 });

  // El viewport creció con el pane y volvió a llenarlo: no hay área muerta nueva.
  await expect
    .poll(async () => (await viewport(page).boundingBox())?.height ?? 0)
    .toBeGreaterThan(before);
  expect(await bottomGap(ui.panel, viewport(page))).toBeLessThanOrEqual(2);
});
