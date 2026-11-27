# Convenciones de stack

`ARCHITECTURE.md` define el esqueleto del sistema. Este directorio define **cómo se aplica**
en un stack concreto. Un proyecto elige **un** perfil y lo referencia en `ARCHITECTURE.md`.

## Perfiles disponibles

| Perfil | Para | Archivo |
| --- | --- | --- |
| Python backend | servicios, CLIs y librerías en Python | `python-backend.md` |
| Tauri | apps de escritorio con núcleo Rust y presentación TS | `tauri.md` |
| React Native | apps móviles con núcleo TypeScript | `react-native.md` |

## Perfiles de UI

El contrato de diseño vive en `DESIGN.md` y la fuente de tokens en `design/tokens.json`.
La implementación por plataforma:

| Perfil | Para | Archivo |
| --- | --- | --- |
| Web UI | CSS global, tokens y temas | `ui-web.md` |
| Flutter UI | widgets, `ThemeExtension` y temas | `ui-flutter.md` |
| Compose / KMP UI | composables, `CompositionLocal` y temas | `ui-kmp.md` |
| i18n web | textos, locales y paridad de claves | `i18n-web.md` |

## Perfiles de verificación de comportamiento

`JOURNEYS.md` define el contrato; cada plataforma fija cómo se **opera** el producto:

| Perfil | Para | Archivo |
| --- | --- | --- |
| Web (Playwright) | journeys de una app web | `e2e-web.md` |

> Un stack sin perfil de journeys puede declarar su deuda, pero no puede declarar el
> comportamiento "verificado" sin operar la app. Ver `QUALITY.md` §9.2.

> Al adoptar otro stack, agregá un perfil nuevo. No copies uno existente cambiando el
> lenguaje a medias: cambian las reglas de dependencia, el composition root y las
> herramientas de verificación.

## Cómo agregar un perfil

1. Copiá la estructura de un perfil existente.
2. Mantené el esqueleto de `ARCHITECTURE.md`; adaptá solo el mecanismo.
3. Definí la **verificación ejecutable** (test de dependencias, linter de arquitectura,
   etc.). Sin verificación, no es perfil: es una sugerencia.
4. Referencialo en `ARCHITECTURE.md` §12.

## Regla

Si un perfil contradice una regla `[obligatoria]`, la regla gana. La contradicción se
resuelve con un ADR, no borrando la marca.
