import type { TOptions } from "i18next";

import i18n from "./index";

type Key = Extract<Parameters<typeof i18n.t>[0], string>;

/**
 * Traducción fuera de React (configuración, menús construidos al render).
 * No la uses a nivel de módulo si el idioma puede cambiar después.
 */
export function translateIt(key: Key, options?: TOptions): string {
  const translate = i18n.t as unknown as (key: Key, options?: TOptions) => string;
  return translate(key, options);
}
