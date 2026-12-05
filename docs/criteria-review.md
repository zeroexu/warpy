# Juicio advisory sobre criterios

`scripts/criteria-review` pregunta si los criterios de aceptación son **realmente verificables**
en el nivel que declaran. Es la pieza B1 de `docs/propuestas/0001`.

## Por qué esto y `card-check` son cosas distintas

`card-check` es determinista y verifica **estructura**: que cada criterio declare `nivel` y
`oráculo`, que exista `## Journeys`. Cuesta cero tokens y bloquea.

Pero un criterio puede tener todos los campos y seguir siendo una opinión:

```markdown
- [ ] AC-1 (nivel: unit · oráculo: estado) la búsqueda funciona bien
- [ ] AC-2 (nivel: render · oráculo: visual) al hacer clic se abre el detalle
```

Las dos líneas pasan `card-check`. Ninguna es verificable: «funciona bien» no es un resultado
observable, y una interacción declarada `render` con oráculo `visual` no afirma
comportamiento (`JOURNEYS.md` §3, `QUALITY.md` §6). Detectar eso es **juicio**, y el juicio no
es gratis.

Por eso B1 es **señal, no gate**. Bloquear con un modelo sería comprar variabilidad en el
punto donde hace falta cero: el intake. Bloquear ahí, además, empuja al agente a inventar
criterios que pasen el filtro, que es peor que un criterio flojo.

## Qué hace, en orden

1. **Corre `card-check`.** Si la estructura está rota, no gasta un token: arreglá eso primero.
   Un modelo no tiene nada que juzgar sobre una tarjeta incompleta.
2. **Llama al modelo** con la tarjeta como contexto y le pide hallazgos en un formato fijo,
   una línea por hallazgo (`HALLAZGO: AC-N: motivo`), o `SIN-HALLAZGOS`.
3. **Imprime los hallazgos.** Sale `0` siempre, salvo `--strict`.

```sh
./scripts/criteria-review CARD-0001 --model <modelo barato>
./scripts/criteria-review CARD-0001 --strict --model <modelo>   # para un job opcional
```

| Salida | Significa |
| --- | --- |
| `0` | revisado, sin hallazgos — o con hallazgos en modo advisory |
| `1` | con `--strict`: hay hallazgos, o la estructura está rota |
| `3` | no se pudo revisar (el runner falló, no respondió, o respondió fuera de formato) |

`3` importa: un revisor que no respondió **no es** «todo bien». Tratarlo como verde es el
mismo falso positivo que este repo ya combatió en la cobertura y en el verificador.

## Permisos: acá sí `dont-ask`

A diferencia de `verify` (que necesita shell para correr `check --full`), este paso **no
necesita shell**: la tarjeta va en el prompt y la respuesta se captura por stdout. Por eso
corre con `--permission-mode dont-ask`, que es fail-closed: si el modelo intentara escribir o
ejecutar algo, se lo deniega. Es la versión estricta que `verify` no puede usar.

## El hook

`.commandcode/hooks/criteria-review.sh` lo dispara en `PostToolUse` (matcher `write|edit`)
cuando se escribe una tarjeta. Es advisory por diseño: entrega los hallazgos por
`systemMessage` (aviso al humano) y `additionalContext` (contexto para el modelo), **no** con
`exit 2`. El bloqueo estructural ya lo hace `card-check`.

**Viene apagado.** Solo actúa si `CRITERIA_REVIEW_MODEL` está definido, porque un modelo por
cada escritura de tarjeta es latencia y tokens que no siempre querés. Para activarlo:

```sh
export CRITERIA_REVIEW_MODEL=<modelo barato>
```

## Cuándo conviene usarlo

- **Antes de aprobar criterios** (`/hito`): es su punto natural. Un criterio flojo aprobado se
  paga caro después, cuando el verificador lo descubre con la slice ya implementada.
- **En un job opcional de CI**, con `--strict`, para que quede registro sin bloquear merges.
- **No** en el bucle rápido del worker: ahí alcanza `card-check`.

## Qué NO hace

- **No reemplaza la aprobación humana.** `SLICING.md` §4: los criterios los aprueba el humano
  en `todo`. Esto le llega con una segunda lectura, no decide por él.
- **No valida la implementación.** Eso es `scripts/verify`.
- **No es determinista.** Dos corridas pueden dar hallazgos distintos. Es señal, y así se lee.

## Prueba del propio revisor

`scripts/criteria-review.test` prueba cada respuesta con un runner falso, sin gastar tokens:
sin hallazgos, con hallazgos, advisory vs `--strict`, runner que falla, respuesta vacía,
respuesta fuera de formato, estructura rota y `--dry-run`. Si tocás `criteria-review.sh`, corré
`./scripts/criteria-review.test`.

## Variables

| Variable | Default | Para qué |
| --- | --- | --- |
| `CRITERIA_MODEL` / `--model` | el de la sesión | modelo (usá uno barato) |
| `CRITERIA_REVIEW_MODEL` | vacío (hook apagado) | activa el hook con este modelo |
| `CRITERIA_MAX_TURNS` | `3` | tope de turnos |
| `CRITERIA_RUNNER` | `cmd` | binario headless (tests o wrappers) |
| `CARD_CHECK_CMD` | `./scripts/card-check` | validador de estructura |
