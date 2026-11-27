import { test, expect } from "../fixtures/journey";
import { exampleSurface } from "../selectors/example";

// Un test por criterio de aceptación. El nombre referencia el criterio.
// Contrato: JOURNEYS.md §3 y CONVENTIONS/e2e-web.md §4.

test("AC-1: al crear un registro con nombre válido, aparece en la lista", async ({ page }) => {
  const ui = exampleSurface(page);
  const name = `registro-${Date.now()}`;

  await page.goto("/");

  await ui.newButton("Nuevo").click();
  await ui.field("Nombre").fill(name);
  await ui.newButton("Guardar").click();

  await expect(ui.item(name)).toBeVisible();
});

test("AC-2: al enviar el formulario vacío, se muestra el error y no se crea nada", async ({
  page,
}) => {
  const ui = exampleSurface(page);

  await page.goto("/");

  await ui.newButton("Nuevo").click();
  await ui.newButton("Guardar").click();

  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(0);
});

// Excepción declarada de invariante: visible en el diff, nunca silenciosa.
test.describe("superficie con recurso externo", () => {
  test.use({ allowFailedRequests: [/\/favicon\.ico$/] });

  test("AC-3: la vista carga sin errores propios", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("main")).toBeVisible();
  });
});
