import { expect, gotoReady, test } from "../fixtures/journey";
import { workspace } from "../selectors/workspace";

const typeIn = async (input: import("@playwright/test").Locator, text: string) => {
  await input.click();
  await input.page().keyboard.type(text);
  await input.page().keyboard.press("Enter");
};

test("AC-2/AC-3: nueva pestaña abre su propia sesión y cada salida persiste", async ({
  page,
  t,
}) => {
  await gotoReady(page);
  const ui = workspace(page, t);

  await expect(ui.tabs).toHaveCount(1);
  await expect(ui.panels).toHaveCount(1);

  await typeIn(ui.inputs.first(), "echo hola");
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\nhola\n");

  await ui.newTab.click();
  await expect(ui.tabs).toHaveCount(2);

  // La segunda pestaña monta su propia terminal: hay dos panes y dos sesiones.
  await expect(ui.panels).toHaveCount(2);

  // La pestaña activa (la nueva) arranca sin la salida de la primera.
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .not.toContain("\nhola\n");

  await typeIn(ui.inputs.first(), "echo dos");
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\ndos\n");

  // AC-3: al volver a la pestaña 1, `hola` sigue y `dos` no se filtró.
  await ui.tabs.nth(0).click();
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\nhola\n");
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .not.toContain("\ndos\n");

  // Y la pestaña 2 conserva `dos` sin `hola`.
  await ui.tabs.nth(1).click();
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\ndos\n");
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .not.toContain("\nhola\n");
});

test("AC-5: cerrar una pestaña cierra solo su sesión", async ({ page, t }) => {
  await gotoReady(page);
  const ui = workspace(page, t);

  await ui.newTab.click();
  await expect(ui.tabs).toHaveCount(2);
  await expect(ui.panels).toHaveCount(2);

  await typeIn(ui.inputs.first(), "echo dos");
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\ndos\n");

  await ui.closeTab.click();
  await expect(ui.tabs).toHaveCount(1);
  await expect(ui.panels).toHaveCount(1);

  // La sesión que queda sigue operativa y no heredó la salida de la cerrada.
  await typeIn(ui.inputs.first(), "echo sigue");
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\nsigue\n");
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .not.toContain("\ndos\n");
});

test("AC-6: la pestaña 13 se rechaza por el núcleo y al cerrar una vuelve a ser posible", async ({
  page,
  t,
}) => {
  await gotoReady(page);
  const ui = workspace(page, t);

  for (let index = 1; index < 12; index += 1) {
    await ui.newTab.click();
  }
  await expect(ui.tabs).toHaveCount(12);
  await expect(ui.panels).toHaveCount(12);

  await ui.newTab.click();
  await expect(ui.error).toBeVisible();
  await expect(ui.tabs).toHaveCount(12);

  await ui.closeTab.click();
  await expect(ui.tabs).toHaveCount(11);
  await ui.newTab.click();
  await expect(ui.tabs).toHaveCount(12);
  await expect(ui.error).toHaveCount(0);
});

test("AC-9: reordenar desde la terminal conserva títulos, sesiones y no filtra escape", async ({
  page,
  t,
}) => {
  await gotoReady(page);
  const ui = workspace(page, t);
  const titleOf = async (index: number) => (await ui.tabs.nth(index).textContent())?.trim() ?? "";

  for (let index = 1; index < 3; index += 1) {
    await ui.newTab.click();
  }
  await expect(ui.tabs).toHaveCount(3);

  const before = [await titleOf(0), await titleOf(1), await titleOf(2)];
  expect(new Set(before).size).toBe(3);

  // El atajo se usa DESDE la terminal, no tras enfocar el botón de la pestaña.
  await typeIn(ui.inputs.first(), "echo foco");
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\nfoco\n");
  await expect(ui.inputs.first()).toBeFocused();

  // El criterio aprobado es `Alt+←` desde la terminal (no solo desde el botón).
  await page.keyboard.press("Alt+ArrowLeft");

  await expect(ui.tabs.nth(1)).toHaveText(before[2]);
  const after = [await titleOf(0), await titleOf(1), await titleOf(2)];
  expect([...after].sort()).toEqual([...before].sort());
  expect(after[1]).not.toBe(after[0]);

  // Sigue activa y con su salida; el atajo no se escribió como secuencia de escape.
  await expect(ui.tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  const output = (await ui.outputs.first().textContent()) ?? "";
  expect(output).toContain("\nfoco\n");
  expect(output).not.toMatch(/\[1;3D|\[1;3C/);

  // `Alt+→` la devuelve a la posición original, también fuera de la sesión.
  await page.keyboard.press("Alt+ArrowRight");
  await expect(ui.tabs.nth(2)).toHaveText(before[2]);
  await expect(ui.tabs.nth(2)).toHaveAttribute("aria-selected", "true");

  // El alias `Ctrl+Shift+PageUp` (atajo de terminales) sigue disponible.
  await page.keyboard.press("Control+Shift+PageUp");
  await expect(ui.tabs.nth(1)).toHaveText(before[2]);
  expect((await ui.outputs.first().textContent()) ?? "").not.toMatch(/\[1;3D|\[1;3C/);
});

test("AC-10: cerrar un pane individual libera solo ese pane", async ({ page, t }) => {
  await gotoReady(page);
  const ui = workspace(page, t);

  await ui.splitRight.click();
  await expect(ui.panels).toHaveCount(2);

  await typeIn(ui.inputs.nth(0), "echo izq");
  await expect
    .poll(async () => (await ui.outputs.nth(0).textContent()) ?? "")
    .toContain("\nizq\n");
  await typeIn(ui.inputs.nth(1), "echo der");
  await expect
    .poll(async () => (await ui.outputs.nth(1).textContent()) ?? "")
    .toContain("\nder\n");

  // Se cierra el pane enfocado (el derecho). El izquierdo sigue vivo con SU salida.
  await ui.closePane.click();
  await expect(ui.panels).toHaveCount(1);
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\nizq\n");
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .not.toContain("\nder\n");

  await typeIn(ui.inputs.first(), "echo sigue");
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\nsigue\n");
});
