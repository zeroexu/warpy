# Tokens de diseño

`tokens.json` es la fuente de verdad **neutral a la plataforma**. Los valores numéricos están
en **px base**; cada plataforma los mapea a su unidad:

- web: `rem` (dividir por `meta.baseRemPx`, 16);
- Flutter: `dp` para spacing/tamaño y `sp` para texto;
- Compose/KMP: `dp` y `sp`.

## Estructura

| Clave | Contenido |
| --- | --- |
| `meta.baseRemPx` | base de conversión a rem (16) |
| `fontFamily` | familias sans/mono |
| `space` | escala de spacing en px |
| `font` | escala tipográfica en px |
| `lineHeight` | factores sin unidad |
| `radius` | radios en px |
| `borderWidth` | bordes en px |
| `motion` | duraciones en ms y easing |
| `z` | capas |
| `breakpoint` | anchos en px |
| `themes` | mapas semánticos de color por tema |

## Reglas

- Un tema define **solo** claves `color-*`. Nunca spacing, tipo, radio ni sombras.
- Todos los temas definen el mismo set de claves.
- Para agregar un valor, se agrega acá y se regeneran los artefactos de cada plataforma.
  No se hardcodea en un componente.
- Cambiar la escala o un rol semántico es una decisión estructural: ADR.

## Generación

En web, `templates/ui/tokens.css` y `templates/ui/themes/*.css` son la materialización de
este archivo. En Flutter/KMP se genera una clase/objeto de tokens. Si cambiás `tokens.json`,
regenerá y corré el chequeo (`check-tokens.mjs`).
