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

  // Un split nace al 50 %: el handle lo reporta y los límites son los del modelo (20/80).
  await expect(handle).toHaveAttribute("aria-valuenow", "50");
  await expect(handle).toHaveAttribute("aria-valuemin", "20");
  await expect(handle).toHaveAttribute("aria-valuemax", "80");

  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");

  // El valor ahora refleja la proporción real del modelo (50 + 2*5 = 60), no un contador local.
  await expect(handle).toHaveAttribute("aria-valuenow", "60");

  await expect
    .poll(async () => (await ui.panels.first().boundingBox())?.width ?? 0)
    .toBeGreaterThan(before?.width ?? 0);

  // Acotado por el modelo: 8 pasos más no pasan del 80 %, aunque un contador local llegaría al 100.
  for (let step = 0; step < 8; step += 1) {
    await page.keyboard.press("ArrowRight");
  }
  await expect(handle).toHaveAttribute("aria-valuenow", "80");
});
