import { expect, gotoReady, test } from "../fixtures/journey";
import { workspace } from "../selectors/workspace";

const typeIn = async (input: import("@playwright/test").Locator, text: string) => {
  await input.click();
  await input.page().keyboard.type(text);
  await input.page().keyboard.press("Enter");
};

test("AC-4: dividir muestra dos terminales independientes", async ({ page, t }) => {
  await gotoReady(page);
  const ui = workspace(page, t);

  await typeIn(ui.inputs.first(), "echo hola");
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\nhola\n");

  await ui.splitRight.click();
  await expect(ui.panels).toHaveCount(2);
  await expect(ui.splitHandles).toHaveCount(1);

  // El pane nuevo está vacío: no hereda la salida del primero.
  await expect
    .poll(async () => (await ui.outputs.nth(1).textContent()) ?? "")
    .not.toContain("\nhola\n");

  await typeIn(ui.inputs.nth(1), "echo dos");
  await expect
    .poll(async () => (await ui.outputs.nth(1).textContent()) ?? "")
    .toContain("\ndos\n");
  // Escribir en uno no aparece en el otro.
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .not.toContain("\ndos\n");
});

test("AC-8: resize de ventana reacomoda ambos panes", async ({ page, t }) => {
  await gotoReady(page);
  const ui = workspace(page, t);

  await ui.splitDown.click();
  await expect(ui.panels).toHaveCount(2);

  const before = await ui.panels.first().boundingBox();
  await page.setViewportSize({ width: 640, height: 700 });
  await expect
    .poll(async () => (await ui.panels.first().boundingBox())?.width ?? 0)
    .toBeLessThan(before?.width ?? Number.POSITIVE_INFINITY);

  // Ambos panes siguen visibles y montados tras el resize.
  await expect(ui.panels).toHaveCount(2);
  await expect(ui.outputs).toHaveCount(2);
});

test("AC-8: arrastrar el separador cambia la proporción del pane", async ({ page, t }) => {
  await gotoReady(page);
  const ui = workspace(page, t);

  await ui.splitRight.click();
  await expect(ui.panels).toHaveCount(2);
  await expect(ui.splitHandles).toHaveCount(1);

  const handle = ui.splitHandles.first();
  const before = await ui.panels.first().boundingBox();

  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");

  await expect
    .poll(async () => (await ui.panels.first().boundingBox())?.width ?? 0)
    .toBeGreaterThan(before?.width ?? 0);

  // El separador reporta la nueva proporción a lectores de pantalla.
  await expect(handle).not.toHaveAttribute("aria-valuenow", "50");
});
