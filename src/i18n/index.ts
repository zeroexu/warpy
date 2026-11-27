import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import es from "./locales/es.json";

export const resources = {
  en: { translation: en },
  es: { translation: es },
} as const;

const stored =
  typeof window !== "undefined" ? window.localStorage.getItem("lang") : null;

const detected =
  stored ??
  (typeof navigator !== "undefined"
    ? navigator.language.split("-")[0]
    : "en");

void i18n.use(initReactI18next).init({
  resources,
  lng: detected,
  fallbackLng: "en",
  supportedLngs: ["en", "es"],
  load: "languageOnly",
  interpolation: { escapeValue: false },
  returnNull: false,
});

if (typeof document !== "undefined") {
  document.documentElement.lang = i18n.language;

  i18n.on("languageChanged", (lng) => {
    document.documentElement.lang = lng;
    window.localStorage.setItem("lang", lng);
  });
}

export default i18n;
