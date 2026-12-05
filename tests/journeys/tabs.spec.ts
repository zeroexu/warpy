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
  await typeIn(ui.inputs.first(), "echo hola");
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\nhola\n");

  await ui.newTab.click();
  await expect(ui.tabs).toHaveCount(2);

  // La pestaña nueva arranca vacía: la salida de la primera no se filtra.
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .not.toContain("\ndos\n");

  await typeIn(ui.inputs.first(), "echo dos");
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\ndos\n");

  // Alternar: la pestaña 1 conserva "hola" y la 2 conserva "dos".
  await ui.tabs.nth(0).click();
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\nhola\n");

  await ui.tabs.nth(1).click();
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\ndos\n");
});

test("AC-5: cerrar una pestaña cierra solo su sesión", async ({ page, t }) => {
  await gotoReady(page);
  const ui = workspace(page, t);

  await ui.newTab.click();
  await expect(ui.tabs).toHaveCount(2);

  await typeIn(ui.inputs.first(), "echo dos");
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\ndos\n");

  await ui.closeTab.click();
  await expect(ui.tabs).toHaveCount(1);
  await expect(ui.panels).toHaveCount(1);

  // La sesión que queda sigue operativa.
  await typeIn(ui.inputs.first(), "echo sigue");
  await expect
    .poll(async () => (await ui.outputs.first().textContent()) ?? "")
    .toContain("\nsigue\n");
});

test("AC-6: la pestaña 13 se rechaza y al cerrar una vuelve a ser posible", async ({
  page,
  t,
}) => {
  await gotoReady(page);
  const ui = workspace(page, t);

  for (let index = 1; index < 12; index += 1) {
    await ui.newTab.click();
  }
  await expect(ui.tabs).toHaveCount(12);

  await ui.newTab.click();
  await expect(ui.error).toBeVisible();
  await expect(ui.tabs).toHaveCount(12);

  await ui.closeTab.click();
  await expect(ui.tabs).toHaveCount(11);
  await ui.newTab.click();
  await expect(ui.tabs).toHaveCount(12);
  await expect(ui.error).toHaveCount(0);
});
