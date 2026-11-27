import type { TOptions } from "i18next";
import i18n from "./index";

type Key = Parameters<typeof i18n.t>[0];

/**
 * Traducción fuera de React (configuración, menús construidos al render).
 * No la uses a nivel de módulo si el idioma puede cambiar después.
 */
export function translateIt(key: Key, options?: TOptions): string {
  return i18n.t(key, options) as string;
}
