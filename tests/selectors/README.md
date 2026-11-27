# Selectores estables

Una fuente por pantalla/superficie. Un cambio de markup se arregla en un solo sitio.
Orden de preferencia y prohibiciones: `CONVENTIONS/e2e-web.md` §3.

```ts
// tests/selectors/example.ts
import type { Page, Locator } from "@playwright/test";

export const exampleSurface = (page: Page) => ({
  // 1. rol + nombre accesible (por defecto)
  newButton: (name: string): Locator => page.getByRole("button", { name }),

  // 2. label real para formularios
  field: (name: string): Locator => page.getByLabel(name),

  // 3. contenido estable
  item: (name: string): Locator => page.getByRole("listitem", { name }),

  // 4. último recurso: algo sin semántica propia
  statusBanner: (): Locator => page.getByTestId("status-banner"),
});
```

Reglas:

- El nombre del selector describe la **intención**, no el estilo.
- Nunca `nth-child`, clases de presentación, XPath ni estructura del DOM.
- Si falta rol o nombre accesible, la corrección es de accesibilidad (`DESIGN.md` §6).
