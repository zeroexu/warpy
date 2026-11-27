---
name: ui
description: Aplicar el sistema de diseño del proyecto al tocar UI, CSS, temas o widgets. Usar cuando la slice modifique estilos, componentes visuales, tokens o accesibilidad.
---

# UI

Este proyecto tiene un contrato de diseño en `DESIGN.md` y un perfil por stack en
`CONVENTIONS/ui-web.md`. Leelos antes de tocar UI. La fuente de tokens es
`design/tokens.json`.

## Reglas

1. **Tokens, no valores.** Usá `var(--space-*)`, `var(--font-*)`, `var(--color-*)`. No
   inventes spacing, colores, radios ni tamaños.
2. **Unidades.** Web: `rem` para tamaño/spacing/tipo/radio; `px` solo para bordes de 1–2px.
   Flutter/Compose: `dp` y `sp`.
3. **Temas.** Un tema define solo `--color-*`. Spacing, tipo y radio son globales.
4. **Sin frameworks sin ADR.** No agregues Tailwind, CSS-in-JS, SASS, librerías de
   componentes ni un paquete de diseño sin decisión registrada.
5. **Sin `!important`** fuera de `reset.css`.
6. **Accesibilidad.** `:focus-visible` visible, labels reales, targets de 44–48px, contraste
   AA, `prefers-reduced-motion`.
7. **No cambies UX/composición** sin que la slice lo pida. Si falta una decisión de producto,
   preguntá.

## Antes de entregar

- `npm run lint:css` (o el linter del stack) verde.
- `npm run check:tokens` verde.
- Estados cubiertos: idle, hover, active, focus, loading, empty, error, disabled, overflow.
- Si agregaste un token, lo agregaste en `design/tokens.json` y regeneraste los artefactos.
- **Comportamiento:** si la slice tiene interacción, existe su journey (`JOURNEYS.md`) y
  `check --full` está verde. Stylelint y tokens verifican la forma, no que el flujo funcione.
- **Accesibilidad ejecutable:** todo interactivo con rol y nombre accesible; el journey lo
  usa como selector y el fixture falla ante violaciones `axe` graves.

## Auditoría visual

La skill `design` puede auditar (`/design checkup`, `/design a11y`, `/design review`) y
extraer tokens (`/design tokenize`). Usala como consultora: sus opiniones de estilo no
reemplazan este contrato.
