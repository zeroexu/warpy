# UI web — starter

Piezas para arrancar un sistema de diseño web con tokens, sin frameworks.

## Archivos

| Archivo | Para qué |
| --- | --- |
| `tokens.css` | spacing, tipo, radio, motion, z-index, breakpoints |
| `themes/light.css` | roles de color del tema claro |
| `themes/dark.css` | roles de color del tema oscuro |
| `reset.css` | reset accesible (foco visible, `:root` en 100%) |
| `base.css` | defaults del documento con tokens |
| `stylelint.config.mjs` | reglas de unidades, colores y tokens |
| `check-tokens.mjs` | usos indefinidos, tokens faltantes y paridad de temas |

## Instalación

1. Copiá `design/tokens.json` a la raíz del proyecto (`design/tokens.json`).
2. Copiá `tokens.css`, `reset.css`, `base.css` y `themes/` a `src/design/`.
3. Importá en este orden: `tokens.css` → `reset.css` → `base.css` → `themes/<actual>.css`
   → componentes.
4. Aplicá `data-theme="light"` o `data-theme="dark"` en `<html>` o `<body>`.
5. Instalá las devDependencies:

```bash
npm i -D stylelint stylelint-config-standard
```

6. Agregá scripts:

```json
{
  "scripts": {
    "lint:css": "stylelint \"src/**/*.css\"",
    "check:tokens": "node scripts/check-tokens.mjs . design/tokens.json src"
  }
}
```

7. Sumá ambos al `check` del proyecto (`scripts/check`):

```sh
LINT_CMD="npm run lint:css"
COVERAGE_CMD="npm run check:tokens"
```

## Agregar un tema

1. Agregá el mapa de roles en `design/tokens.json` bajo `themes.<nombre>`.
2. Creá `src/design/themes/<nombre>.css` con **todos** los roles `--color-*`.
3. Corré `npm run check:tokens`: falla si falta un rol o si el tema define algo que no es
   color.

## Reglas

- Tokens solo en `tokens.css` y `themes/`; los componentes usan `var(--*)`.
- `rem` para tamaño/spacing/tipo/radio; `px` solo para bordes de 1–2px.
- Nada de colores crudos en componentes.
- Nada de `!important` fuera de `reset.css`.
- `:focus-visible` siempre visible.
