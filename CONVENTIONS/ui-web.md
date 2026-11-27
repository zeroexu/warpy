# Convención de UI — Web / CSS

> Perfil de `DESIGN.md` para web. Aplica el contrato de tokens a CSS global, sin frameworks
> de diseño salvo ADR.

## 1. Estructura

```text
src/
  design/
    tokens.css              # primitivos + spacing/tipo/radio/motion (global)
    reset.css               # reset accesible
    base.css                # tipografía y defaults del documento
    themes/
      light.css             # SOLO --color-*
      dark.css              # SOLO --color-*
    components/
      <component>.css       # estilos del componente, solo tokens
  main.ts                   # importa tokens, reset, base, theme y componentes
```

Orden de import: `tokens.css` → `reset.css` → `base.css` → `themes/<actual>.css` →
`components/*.css`. El tema se aplica con `[data-theme="light|dark"]` en `<html>` o `<body>`.

## 2. Unidades

- **[obligatoria]** `rem` para tamaño, spacing, tipografía y radio.
- **[obligatoria]** `px` solo para bordes de 1–2px y `outline`.
- **[obligatoria]** `0` sin unidad. Nada de `0px`.
- **[obligatoria]** `em` no se usa para tamaños; solo si una medida debe escalar con el texto
  del contenedor y está justificado.
- **[obligatoria]** `vh/dvh/svh` solo para layout de página, nunca para el tamaño de un
  componente.
- **[obligatoria]** `:root { font-size: 100% }`. No fijar `16px`: se pisa la preferencia del
  usuario.

## 3. Naming

- Componentes con prefijo estable: `.button`, `.button--primary`, `.card__title`.
- Estados: `:hover`, `:focus-visible`, `[aria-pressed="true"]`, `[data-state="loading"]`.
- Tokens: `--color-*`, `--space-*`, `--font-*`, `--line-*`, `--radius-*`, `--border-*`,
  `--shadow-*`, `--z-*`, `--duration-*`, `--ease-*`, `--breakpoint-*`.
- **[obligatoria]** Un componente no define colores crudos ni tamaños fuera de la escala.

## 4. Temas

- **[obligatoria]** Los archivos de `themes/` definen **solo** `--color-*`.
- **[obligatoria]** Todos los temas definen el mismo set de roles.
- **[obligatoria]** Spacing, tipo, radio, sombras y z-index viven en `tokens.css`.
- **[recomendada]** Un tema nuevo se agrega a `design/tokens.json` y se materializa en
  `themes/<name>.css`.

## 5. Reset y base

- `reset.css` no elimina el foco: define `:focus-visible` con `var(--color-focus)` y
  `outline-offset`.
- `reset.css` puede usar `!important` solo en `[hidden]` y `prefers-reduced-motion`; el
  stylelint lo permite por override.
- `base.css` aplica `background`, `color`, tipografía y line-height con tokens.
- No se estilizan elementos por ID. Preferir clases y atributos.

## 6. Verificación

- **[obligatoria]** `stylelint` en el `check` (`npm run lint:css` o equivalente).
- **[obligatoria]** `check-tokens.mjs` valida que:
  - toda `var(--token)` usada esté definida;
  - cada tema defina todos los roles de `tokens.json`;
  - ningún tema defina spacing/tipo/radio/sombras.
- **[obligatoria]** **Comportamiento:** la UI se opera con journeys (`JOURNEYS.md`,
  `CONVENTIONS/e2e-web.md`). Stylelint y tokens verifican la **forma**; no dicen si el botón
  hace lo que promete.
- **[obligatoria]** **Accesibilidad ejecutable:** el fixture de journeys falla ante violaciones
  `axe` `serious|critical` y exige rol y nombre accesible en los interactivos. Una isla de UI
  sin rol accesible rompe el journey, no solo la auditoría.
- **[recomendada]** Contraste: verificar AA en texto (4.5:1) y UI (3:1).
- **[recomendada]** Regresión visual (O3) de las pantallas clave; empieza advisory y se
  promueve a gate cuando el ruido esté bajo.
- **[obligatoria]** Un defecto visual o de interacción escapado se convierte en un check
  (stylelint, token check o journey nuevo).

## 7. Accesibilidad

- Foco visible en todo interactivo; `:focus-visible` con contraste 3:1.
- Labels reales; el placeholder no reemplaza al label.
- Targets de 44×44 px (48 cómodo).
- Sobrevive 200% de zoom y reflow a 320px.
- `prefers-reduced-motion` respetado.
- Estados no comunicados solo por color.

## 8. Reglas para el agente

- Leer `DESIGN.md`, `design/tokens.json` y este archivo antes de tocar CSS.
- Usar tokens existentes; si falta uno, proponerlo, no hardcodear.
- No introducir Tailwind, CSS-in-JS, SASS ni una librería de componentes sin ADR.
- No cambiar la composición/UX de una pantalla sin que la slice lo pida.
- Correr `stylelint` y el chequeo de tokens antes de entregar.

## 9. Checklist

- [ ] Sin colores crudos en componentes.
- [ ] Sin `px` en tamaño/spacing/tipo/radio (salvo bordes).
- [ ] Sin `!important` fuera de `reset.css`.
- [ ] `:focus-visible` presente.
- [ ] Tokens usados existen; temas completos.
- [ ] Todo interactivo tiene rol y nombre accesible (el journey lo usa).
- [ ] Si hay texto visible, sale de `src/i18n` (ver `i18n-web.md`).
- [ ] Si la slice tiene interacción, existe su journey (`JOURNEYS.md`).
- [ ] `stylelint` y `check-tokens` verdes.
