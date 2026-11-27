# Diseño y UI — warpy

> Contrato de diseño **compartido entre plataformas**. Define tokens, unidades, roles y
> accesibilidad. No describe pantallas ni features: eso vive en la slice.
> Las implementaciones por stack viven en `CONVENTIONS/ui-web.md`.

## 0. Cómo leer

- **[obligatoria]** — romperla es un bug de diseño o de accesibilidad.
- **[recomendada]** — camino por defecto; desviarse se anota en la slice.
- **[opcional]** — útil, no obligatoria.

Principio rector: **el diseño es un sistema, no una colección de estilos.** El agente puede
implementar con tokens; no inventa tokens, colores ni spacing.

## 1. Capas de decisión

| Capa | Qué decide | Quién | Cambia |
| --- | --- | --- | --- |
| **UX / producto** | superficie, composición, flujos, jerarquía | humano, por slice | seguido |
| **Design system** | tokens: color, tipo, spacing, radio, motion | humano; ADR | poco |
| **Componentes** | estructura, naming, estados, a11y | humano propone; agente sigue | poco |
| **Implementación** | CSS/widgets de una pantalla | agente, dentro de la slice | por slice |

Regla: la capa 4 es autónoma; la 2 y la 3 se cambian con ADR; la 1 la decide el humano.
Si una slice necesita un token nuevo, se propone; no se hardcodea.

## 2. Contrato de tokens

Fuente de verdad: `design/tokens.json` (valores base en px). Cada plataforma los mapea:

| Plataforma | Spacing / tamaño | Texto | Color |
| --- | --- | --- | --- |
| Web | `rem` (base 16) | `rem` | custom properties |
| Flutter | `dp` | `sp` (respeta textScaler) | `ThemeExtension` / `ColorScheme` |
| Compose / KMP | `dp` | `sp` | `CompositionLocal` / `MaterialTheme` |

Niveles:

1. **Primitivos** — valores crudos (paleta, escala, radio).
2. **Semánticos** — roles (`bg`, `surface`, `text`, `accent`, `danger`, `border`, `focus`).
3. **Componente** — solo si el semántico no alcanza; se documenta.

## 3. Escalas

- **Spacing:** 0, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 → `--space-0` … `--space-16`.
- **Tipo:** 12, 14, 16, 18, 20, 24, 28, 32, 40, 48 → `--font-xs` … `--font-5xl`.
- **Line-height:** `tight` 1.2, `snug` 1.35, `base` 1.5, `relaxed` 1.65.
- **Radio:** 0, 4, 8, 12, 16, full.
- **Borde:** `hairline` 1px, `thick` 2px.
- **Motion:** 100 / 150 / 250 / 350 ms; easing estándar.
- **Z-index:** base, dropdown, sticky, overlay, modal, toast.
- **Breakpoints:** 640, 768, 1024, 1280, 1536.

No inventar valores intermedios. Si falta un paso, se agrega al token y se justifica.

## 4. Unidades

- **[obligatoria] Web:** `rem` para tamaño, spacing, tipo y radio. `px` solo para bordes de
  1–2px y outline. `0` sin unidad. `em` no se usa para tamaños. `vh/dvh/svh` solo para layout
  de página, no para tamaño de componentes.
- **[obligatoria] Flutter/Compose:** `dp` para spacing y tamaño; `sp` para texto. No
  hardcodear densidades ni escalar texto a mano.
- **[obligatoria]** `:root { font-size: 100% }`: se respeta la preferencia del usuario. Se
  documenta que `1rem = 16px` por defecto.

## 5. Color y temas

- **[obligatoria]** Un tema define **solo color**. Spacing, tipo, radio y sombras son
  globales; si cambian con el tema, el layout se mueve.
- **[obligatoria]** Todos los temas definen el **mismo set semántico**. Un tema incompleto
  hereda colores de otro y se ve "casi bien".
- **Roles mínimos:** `bg`, `surface`, `surface-raised`, `text`, `text-muted`, `accent`,
  `accent-contrast`, `border`, `focus`, `success`, `warning`, `danger`.
- **[recomendada]** Paletas nuevas en OKLCH; si el proyecto usa hex/rgb, mantener los roles
  iguales y no mezclar formatos en el mismo token.
- **[obligatoria]** Contraste WCAG AA: 4.5:1 para texto, 3:1 para UI. Nunca color solo:
  todo estado lleva texto, icono o forma.

## 6. Accesibilidad (piso)

- `:focus-visible` visible en todo elemento interactivo. Nunca `outline: none` sin reemplazo.
- Etiquetas reales; el placeholder no es label.
- Targets de 44×44 px (48 cómodo).
- Sobrevive 200% de zoom y reflow a 320px.
- `prefers-reduced-motion` respetado.
- HTML semántico primero; ARIA solo cuando falta semántica nativa.

## 7. Prohibiciones

- Colores hardcodeados en componentes (`#fff`, `rgb()`, `hsl()`): usar `var(--color-*)`.
- `px` para tamaño/spacing/tipo/radio.
- `!important` como herramienta de mantenimiento.
- Frameworks de diseño o CSS-in-JS sin ADR.
- Duplicar un token con otro nombre.
- Tokens de spacing/tipo/radio dentro de un tema.
- Inventar un valor fuera de la escala.

## 8. Copy e i18n

- **[obligatoria]** Toda cadena visible sale de `CONVENTIONS/i18n-web.md`; nada hardcodeado.
- **[obligatoria]** Un archivo por locale (`en.json`, `es.json`), y todas las claves en todos.
- **[obligatoria]** No se concatenan traducciones: placeholders o `<Trans>`.
- **[obligatoria]** Fechas y números con `Intl` y el locale activo.
- **[recomendada]** Idioma base = idioma fuente del producto; `fallbackLng` = base.

## 9. Cómo evoluciona

- Token nuevo o cambio de escala → ADR.
- Componente nuevo → propuesta en la slice; si se repite, se promueve a patrón.
- Deprecar un token: primero alias, después migración, después borrado.
- Cada defecto visual o de a11y escapado se convierte en un check (stylelint, token check,
  test visual) cuando sea posible.
