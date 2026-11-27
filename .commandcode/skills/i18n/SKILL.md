---
name: i18n
description: Preparar interfaces frontend con traducciones. Usar cuando la slice agregue o cambie texto visible, menús, diálogos, errores, labels o locales.
---

# i18n

La norma vive en `CONVENTIONS/i18n-web.md` y el starter en `src/i18n/`. Leelos antes de
tocar texto visible.

## Reglas

1. **Nada hardcodeado.** Todo texto visible (incluidos `aria-label`, `title`, `placeholder`
   y `alt`) sale de `t()` o del helper de traducción.
2. **Todas las locales.** Una clave nueva se agrega en todos los archivos de
   `src/i18n/locales/`, no solo en el idioma base.
3. **No concatenes.** Usá placeholders (`{{name}}`) o `<Trans>`; no pegues fragmentos
   traducidos.
4. **No traduzcas a nivel de módulo.** Un `menu.ts` que llama `translateIt` al importarse
   congela el idioma. Guardá claves y traducí en el render.
5. **Plurales.** Usá `_one` / `_other` (y `_few` / `_many` si aplica), no `{{count}}` con
   un solo texto.
6. **Fechas y números.** `Intl.DateTimeFormat` / `Intl.NumberFormat` con el locale activo.
7. **No inventes traducciones finales.** Si falta una, dejá el texto base marcado y decilo.

## Verificación

- `npm run check:i18n` (paridad de claves y placeholders).
- Si tocaste UI, además stylelint + tokens.

## Alcance

Solo web/React por ahora. Flutter/KMP tendrán su propio perfil con el mismo contrato de
claves, pero otro mecanismo.
