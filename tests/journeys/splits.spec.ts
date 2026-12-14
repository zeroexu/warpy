import { expect, gotoReady, test } from "../fixtures/journey";
import { workspace } from "../selectors/workspace";

const typeIn = async (input: import("@playwright/test").Locator, text: string) => {
  await input.click();
  await input.page().keyboard.type(text);
  await input.page().keyboard.press("Enter");
};

test("AC-4/AC-11: dividir conserva la salida del original y da dos terminales independientes", async ({
  page,
  t,
}) => {
  await gotoReady(page);
  const ui = workspace(page, t);

  await typeIn(ui.inputs.first(), "echo hola");
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\nhola\n");

  await ui.splitRight.click();
  await expect(ui.panels).toHaveCount(2);
  await expect(ui.splitHandles).toHaveCount(1);

  // Dividir NO remonta el pane original: su salida ya producida sigue visible.
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\nhola\n");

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

test("AC-3: en un split cada terminal llena su pane y las salidas son independientes", async ({
  page,
  t,
}) => {
  await gotoReady(page);
  const ui = workspace(page, t);

  await ui.splitRight.click();
  await expect(ui.panels).toHaveCount(2);

  const expectFill = async () => {
    for (let index = 0; index < 2; index += 1) {
      const panel = ui.panels.nth(index);
      const host = panel.locator(".terminal-viewport");
      const pane = await panel.boundingBox();
      const box = await host.boundingBox();
      expect(pane, "el pane debe tener caja").not.toBeNull();
      expect(box, "el viewport debe tener caja").not.toBeNull();
      // Cada terminal llega al borde inferior de su pane: no hay franja muerta.
      expect(Math.abs(pane!.y + pane!.height - (box!.y + box!.height))).toBeLessThanOrEqual(2);
    }
  };

  await expectFill();

  // Independencia de salidas con el split montado.
  await typeIn(ui.inputs.nth(0), "echo izquierda");
  await expect
    .poll(async () => (await ui.outputs.nth(0).textContent()) ?? "")
    .toContain("\nizquierda\n");
  await expect
    .poll(async () => (await ui.outputs.nth(1).textContent()) ?? "")
    .not.toContain("\nizquierda\n");

  await typeIn(ui.inputs.nth(1), "echo derecha");
  await expect
    .poll(async () => (await ui.outputs.nth(1).textContent()) ?? "")
    .toContain("\nderecha\n");
  await expect
    .poll(async () => (await ui.outputs.nth(0).textContent()) ?? "")
    .not.toContain("\nderecha\n");

  // Escribir no rompe el llenado: los bordes siguen coincidiendo.
  await expectFill();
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

test("AC-8: con viewport angosto los controles quedan dentro y sin overflow", async ({
  page,
  t,
}) => {
  await gotoReady(page);
  const ui = workspace(page, t);

  // Reproduce el hallazgo de la ronda 4: muchas pestañas y un split, a 320 px.
  await page.setViewportSize({ width: 320, height: 640 });
  for (let index = 1; index < 10; index += 1) {
    await ui.newTab.click();
  }
  await expect(ui.tabs).toHaveCount(10);
  await ui.splitRight.click();

  // Solo la pestaña activa es visible: sus panes son 2 (las otras 9 quedan montadas y ocultas).
  await expect(page.locator(".workspace-pane-layer[data-active] .terminal-pane")).toHaveCount(2);

  // Sin overflow horizontal: la barra no empuja el documento más allá del viewport.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  // Los controles de crear/cerrar/dividir son alcanzables (su caja cae dentro del viewport).
  for (const control of [ui.newTab, ui.closeTab, ui.splitRight, ui.splitDown]) {
    const box = await control.boundingBox();
    expect(box, "el control debe estar visible").not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(320);
  }
});

// AC-12 en el locale que el usuario opera: «Explorador» es más ancho que «Explorer» y
// destapó overflow a 320 px. El recorrido se escribe en español, no se asume inglés.
test.describe("AC-12 en español", () => {
  test.use({ locale: "es-ES" });

  test("AC-12: a 320 px en español no hay overflow y los controles quedan dentro", async ({
    page,
    t,
  }) => {
    await gotoReady(page);
    const ui = workspace(page, t);

    // La app resolvió el idioma del contexto: los selectores son los del español.
    await expect(page.locator("html")).toHaveAttribute("lang", "es");

    await page.setViewportSize({ width: 320, height: 640 });
    for (let index = 1; index < 10; index += 1) {
      await ui.newTab.click();
    }
    await expect(ui.tabs).toHaveCount(10);
    await ui.splitRight.click();
    await expect(page.locator(".workspace-pane-layer[data-active] .terminal-pane")).toHaveCount(2);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, "sin overflow horizontal en español").toBeLessThanOrEqual(0);

    for (const control of [ui.newTab, ui.closeTab, ui.splitRight, ui.splitDown]) {
      const box = await control.boundingBox();
      expect(box, "el control debe estar visible").not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(320);
    }
  });
});
