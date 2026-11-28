import { expect, gotoReady, test } from "../fixtures/journey";
import { terminalPane } from "../selectors/terminal";

test("AC-4: escribir echo hola muestra hola y el panel es enfocable y redimensionable", async ({
  page,
  t,
}) => {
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

  const before = await ui.resizer.getAttribute("aria-valuenow");
  await ui.resizer.focus();
  await page.keyboard.press("ArrowUp");
  await expect(ui.resizer).not.toHaveAttribute("aria-valuenow", before ?? "");
});
