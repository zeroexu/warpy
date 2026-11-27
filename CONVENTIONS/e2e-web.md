# Convención de journeys — Web (Playwright)

> Implementación de `JOURNEYS.md` para aplicaciones web. Playwright es el runner porque es
> determinista, tiene trace y `a11y` integrados, y no obliga a acoplarse al framework. Otro
> runner puede sustituirlo: lo que **no** se negocia es el bundle de fallo (§6) y los niveles
> (§1).

## 1. Reparto

```text
tests/
  journeys/                 # un archivo por superficie, un test por criterio
    tasks.spec.ts
  fixtures/
    journey.ts              # base: instancia efímera, seed, invariantes O2, bundle
    seed.ts                 # datos únicos por corrida
  selectors/
    tasks.ts                # selectores estables por pantalla (una fuente)
playwright.config.ts
artifacts/journeys/         # salida del runner (gitignoreado)
```

- **[obligatoria]** Un archivo de journeys por superficie (pantalla, módulo, flujo), no un
  archivo por test.
- **[obligatoria]** Los selectores viven en `tests/selectors/`, no repartidos en los specs.
  Un cambio de markup se arregla en un sitio.

## 2. El borde: la app tiene que ser operable por un test

Un journey no puede montar medio sistema a mano. Eso es responsabilidad de la arquitectura.

- **[obligatoria]** La app arranca con un **comando único** y configuración inyectada por
  entorno (`.env.test` o equivalente): puerto, base de datos efímera, seed, desactivación de
  servicios externos.
- **[obligatoria]** El **composition root** acepta esa configuración (`ARCHITECTURE.md` §6).
  Si el test tiene que parchear módulos internos, la app no es booteable y eso es un hallazgo.
- **[obligatoria]** El estado del test no se inspecciona leyendo la base de datos "a mano":
  se afirma por la UI o por un endpoint de test declarado. Si hace falta un endpoint de test,
  es de solo lectura y existe en los entornos que el test usa.

## 3. Selectores

**[obligatoria]** Orden de preferencia, del más estable al más frágil:

1. `getByRole(role, { name })` — rol accesible + nombre. **Por defecto.**
2. `getByLabel(...)` — formularios con label real.
3. `getByText(...)` — contenido, solo si es estable y único.
4. `getByTestId(...)` — último recurso para algo sin semántica propia.

Prohibido:

- selectores por posición (`nth-child`), por clase de presentación (`.btn-primary`) o por
  estructura del DOM;
- XPath;
- texto traducido hardcodeado en el spec: se obtiene del fixture de i18n
  (`CONVENTIONS/i18n-web.md`), salvo que el criterio sea literalmente sobre ese texto.

**[recomendada]** Si algo no tiene rol ni nombre accesible, el problema es de accesibilidad, no
del test. Arreglarlo es parte de la slice (`DESIGN.md` §6).

## 4. Estructura de un journey

```ts
import { test, expect } from "../fixtures/journey";

test("AC-2: al guardar una tarea nueva, aparece en la lista", async ({ page, t }) => {
  const title = t("tasks.new.title");

  await page.getByRole("button", { name: t("tasks.actions.new") }).click();
  await page.getByLabel(t("tasks.fields.title")).fill("Comprar pan");
  await page.getByRole("button", { name: t("common.actions.save") }).click();

  await expect(page.getByRole("listitem", { name: "Comprar pan" })).toBeVisible();
});
```

- **[obligatoria]** El nombre del test referencia el criterio (`AC-2`).
- **[obligatoria]** Esperas por estado (`toBeVisible`), nunca `waitForTimeout`.
- **[obligatoria]** Sin aserciones sobre detalles de presentación que son de `O3`, no de `O1`.

## 5. Fixture de invariantes (O2)

`tests/fixtures/journey.ts` extiende `test` para que **todo** journey herede los invariantes
de `JOURNEYS.md` §5:

```ts
export const test = base.extend<{ consoleErrors: string[] }>({
  page: async ({ page }, use) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));

    await use(page);

    expect(errors, "errores de consola durante el journey").toEqual([]);
  },
});
```

- **[obligatoria]** El arranque de la instancia efímera (servidor + datos) vive en
  `globalSetup`, no en cada test.
- **[obligatoria]** Excepciones declaradas por journey: `{ allow: { console: [/favicon/] } }`.
- **[recomendada]** Incluí `@axe-core/playwright` en el fixture y fallá en `serious|critical`.

## 6. Bundle de fallo

**[obligatoria]** El runner debe emitir los artefactos de `JOURNEYS.md` §6. Configuración
mínima:

```ts
// playwright.config.ts
use: {
  trace: "retain-on-failure",
  screenshot: "only-on-failure",
  video: "retain-on-failure",
},
outputDir: "artifacts/journeys",
```

- **[obligatoria]** Un teardown/reporter escribe `report.json` con journey, criterio, estado,
  ruta del bundle, sha y seed.
- **[obligatoria]** `templates/journeys/report-failures.mjs` imprime el resumen legible.
- **[obligatoria]** El directorio `artifacts/` está en `.gitignore`; se publica como artefacto
  de CI, no como commit.

## 7. `check --full`

```sh
JOURNEY_CMD="npx playwright test"
```

- **[obligatoria]** `scripts/check` corre rápido y no incluye journeys; `--full` los agrega
  junto con la cobertura de comportamiento.
- **[obligatoria]** El journey arranca la app con su propio servidor efímero
  (`webServer` en la config). No depende de un servidor levantado a mano.
- **[recomendada]** Un job de CI por navegador solo si hay soporte real multi-navegador; por
  defecto, uno (Chromium) y declarado.

## 8. Exploratoria

- **[recomendada]** La exploratoria usa un navegador controlado por el agente (no el spec
  fijo), contra la misma instancia efímera.
- **[obligatoria]** Su objetivo se escribe antes: qué flujo, qué se intenta romper.
- **[obligatoria]** Cada hallazgo se convierte en un journey o en una excepción de invariante.
- **[recomendada]** Grabar video de la sesión exploratoria y adjuntarlo al hallazgo.

## 9. Gotchas

- **Animaciones:** fijalas o respetá `prefers-reduced-motion` en el entorno de test. Un fade
  de 250 ms convierte un test en flaky.
- **Fuentes:** cargalas localmente o esperá `document.fonts.ready`; el fallback cambia el
  layout y rompe los goldens.
- **Hidratación:** esperá estado interactivo antes de clickear, no `networkidle` a ciegas.
- **Zona horaria y locale:** fijalos en la config (`timezoneId`, `locale`) o los tests de
  fechas fallan en otra máquina.
- **No mockees la app bajo prueba.** Se mockean las dependencias externas declaradas, en el
  borde, no los módulos internos.
- **Estado compartido entre tests:** cada test crea sus datos; el orden no puede importar.

## 10. Checklist

- [ ] cada criterio con superficie operada tiene su journey con O1;
- [ ] nombres de test referencian el criterio;
- [ ] selectores por rol y nombre, centralizados;
- [ ] fixture de invariantes activo (consola, red, a11y);
- [ ] `retries: 0`, instancia efímera, datos sembrados;
- [ ] bundle completo y `report.json` en cada fallo;
- [ ] `check --full` verde en un checkout limpio;
- [ ] cuarentena vacía o declarada con dueño y fecha.
