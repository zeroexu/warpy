# Convención de i18n — Web / React

> **Solo frontend.** Toda cadena visible para el usuario pasa por el sistema de traducción.
> El contrato de claves es neutral; el mecanismo de Flutter/KMP será otro perfil.

## 0. Regla de oro

- **[obligatoria]** Ninguna cadena visible hardcodeada en JSX, menús, diálogos, toasts,
  placeholders, `aria-label`, `title`, `alt` ni títulos de ventana.
- **[obligatoria]** Todas las locales definen el **mismo set de claves**.
- **[obligatoria]** No se concatenan traducciones: se usan placeholders o `<Trans>`.
- **[obligatoria]** No se traducen identificadores, nombres de archivo internos, logs ni
  códigos de error de dominio.
- **[obligatoria]** Los errores de API se mapean de código a mensaje traducido en **un solo
  sitio**; no se muestra el texto crudo del backend.

## 1. Claves

- Preferí namespaces con puntos: `common.actions.save`, `menu.file.new`, `errors.load.failed`.
- Claves por **intención**, no por texto: `menu.file.new`, no `nuevo_proyecto`.
- No construyas claves dinámicamente con strings; usá uniones explícitas.
- Plurales con `_one` / `_other` (y `_few` / `_many` si el idioma lo requiere).
- Placeholders con nombre: `{{count}}`, `{{path}}`, `{{error}}`.
- Un proyecto puede usar claves planas con prefijo (`menu_new_project`) si ya viene así;
  lo que no se puede es mezclar ambos estilos en el mismo código nuevo.

## 2. Archivos

```text
src/i18n/
  index.ts              # init de i18next
  translate.ts          # helper para fuera de React
  resources.d.ts        # tipado de claves
  locales/
    en.json             # idioma base (fuente)
    es.json
```

- Un archivo por locale. Evita un monolito con todas las lenguas: los PR se pisan.
- Idioma base = idioma fuente del producto; `fallbackLng` = base.
- `supportedLngs` explícito; `load: "languageOnly"`.

## 3. Setup

- i18next + react-i18next.
- `lng` desde la preferencia persistida o `navigator.language`, con fallback al base.
- `interpolation.escapeValue: false` (React ya escapa).
- `returnNull: false`.
- `saveMissing` en desarrollo; `missingKeyHandler` para loguear.
- Persistir el idioma (p. ej. `localStorage`) y actualizar `document.documentElement.lang`
  al cambiar.

## 4. Tipado

- Aumentá `CustomTypeOptions` con `typeof en` para que `t()` valide las claves.
- En componentes usá `useTranslation()` y `t("clave")`.
- `translate.ts` es solo para código fuera de React (configuración, menús); no para JSX.
- No uses `Record<string, any>` para las variables: tipá las opciones.

## 5. Componentes

- `useTranslation()` dentro del componente; `t("clave", { count })`.
- `<Trans>` para texto con componentes embebidos; no partas frases en fragmentos.
- Fechas, números y monedas: `Intl.DateTimeFormat`, `Intl.NumberFormat`,
  `Intl.RelativeTimeFormat` con el locale activo.
- **No traduzcas a nivel de módulo** (p. ej. un `menu.ts` que llama `translateIt` al
  importarse): el texto queda congelado y no cambia al cambiar de idioma. Guardá la clave y
  traducí en el render, o pasá `t` a una función que construya el menú.
- `aria-label`, `title`, `placeholder` y `alt` también se traducen.

## 6. Verificación

- `scripts/check-i18n.mjs` compara claves y placeholders entre locales; falla si falta,
  sobra, queda vacío o cambia un placeholder.
- Corre en el `check` del proyecto.
- Un test que verifique que todas las locales tienen el mismo set.
- La calidad de la traducción la revisa un humano; el agente no inventa traducciones finales
  sin avisar.

## 7. Reglas para el agente

- Agregá la clave en **todas** las locales, no solo en la base.
- Si falta una traducción, dejá el texto base marcado y decilo; no inventes.
- No hardcodees strings ni concatenes traducciones.
- Si el cambio es de UI, corré `npm run check:i18n` además de stylelint/tokens.

## 8. Fuera de alcance (por ahora)

Flutter/KMP usan otros mecanismos (`gen_l10n`/ARB en Flutter, recursos de Compose en KMP).
El **contrato de claves y placeholders** puede ser el mismo, pero la implementación es un
perfil futuro. Esta norma aplica a web/React.
