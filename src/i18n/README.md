# i18n web — starter

Sistema de traducción para frontend React con i18next. La norma completa está en
`CONVENTIONS/i18n-web.md`.

## Instalación

```bash
npm i i18next react-i18next
```

1. Copiá `index.ts`, `translate.ts`, `resources.d.ts` y `locales/` a `src/i18n/`.
2. Importá el init en el entrypoint:

```ts
import "./i18n";
```

3. Asegurate de que `tsconfig` tenga `"resolveJsonModule": true`.
4. Agregá el script y cablealo al `check`:

```json
{
  "scripts": {
    "check:i18n": "node scripts/check-i18n.mjs src/i18n/locales en.json"
  }
}
```

```sh
I18N_CMD="${I18N_CMD:-npm run check:i18n}"
run "i18n" "$I18N_CMD"
```

## Uso

En componentes:

```tsx
import { useTranslation } from "react-i18next";

export function SaveButton() {
  const { t } = useTranslation();
  return <button type="button">{t("common.actions.save")}</button>;
}
```

Fuera de React (configuración, menús que se construyen al render):

```ts
import { translateIt } from "./i18n/translate";

const label = translateIt("menu.file.new");
```

**No** llames `translateIt` a nivel de módulo si el idioma puede cambiar después.

Plurales:

```json
{ "items": { "count_one": "{{count}} item", "count_other": "{{count}} items" } }
```

```ts
t("items.count", { count: 3 });
```

Cambiar idioma:

```ts
import i18n from "./i18n";
await i18n.changeLanguage("es");
```

`index.ts` persiste la elección y actualiza `document.documentElement.lang`.

## Reglas

- Ninguna cadena visible hardcodeada.
- Toda clave nueva va en **todas** las locales.
- No concatenar traducciones; usar placeholders o `<Trans>`.
- Fechas/números: `Intl` con el locale activo.
- `check:i18n` verde antes de entregar.
