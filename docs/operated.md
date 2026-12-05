# Superficie operada

`scripts/operated` calcula la métrica de `QUALITY.md` §3.3: **qué porcentaje de los flujos de
usuario de una superficie tiene al menos un journey con oráculo O1**. Es la métrica que
responde "¿se probó el producto?", que la cobertura de líneas no puede responder.

## La fórmula, y por qué tiene tres condiciones

```text
operated = 100 * (criterios de UI cubiertos) / (criterios de UI)
```

Un **criterio de UI** es un `AC` de una tarjeta con `nivel: journey`. Un `unit`, `render` o
`contract` no cuenta: no describe una superficie operable.

"Cubierto" exige **tres** cosas, y las tres existen porque las dos últimas son las que se
falsean solas:

1. la tarjeta lo declara en `## Journeys`:
   `- AC-1 → tests/journeys/tasks.spec.ts — afirma: …`
2. el archivo del journey **existe**;
3. el journey **nombra el criterio** en una llamada a `test(...)`: `test("AC-1: …")`.

Sin (2) y (3), escribir una línea en la tarjeta alcanzaría para inflar el número. Ese es
exactamente el falso verde que `QUALITY.md` §3.3 prohíbe: *la cifra la produce un comando
versionado, nunca una persona*.

El id del criterio se busca en el **título del test**, no en el archivo entero: un `AC-1`
mencionado en un comentario no es un criterio ejercitado.

## Salida

Formato del contrato, una línea por superficie:

```text
superficie=tasks: journeys=3, criterios_ui=4 -> operated=75.0
  bajo el umbral 80.0: falta cubrir 1 criterio(s) de UI
```

| Exit | Significa |
| --- | --- |
| `0` | todas las superficies sobre el umbral (o no hay superficie operable) |
| `1` | alguna bajo el umbral |
| `3` | no se pudo calcular (directorio inexistente) |

Sin criterios de nivel `journey` el comando **no inventa una métrica**: dice "sin superficie
operable" y sale `0`. Un proyecto sin UI no tiene por qué fallar.

## De dónde sale la superficie

Por orden de prioridad:

1. el campo explícito de la tarjeta: `> **Superficie:** tablero-tareas`;
2. el nombre del archivo del journey: `tests/journeys/<superficie>.spec.ts`;
3. si la tarjeta no declara ninguna, el criterio queda `sin-superficie` y se reporta.

Un criterio **sin** journey no inventa una superficie propia: se imputa a la de la tarjeta.
Si la tarjeta no tiene ninguna, no hay superficie que medir.

## Deuda declarada

Si la sección `## Journeys` declara **deuda** en vez de journeys (`QUALITY.md` §9.2), el
criterio cuenta en el denominador como **no cubierto**, y el detalle lo marca `deuda`. La
deuda no es cobertura: es una excepción declarada, y declararla no sube el número.

## Integración con `check --full`

`check.sh` lo corre solo con `--full`, porque depende de journeys:

```sh
./scripts/check --full
```

Si `scripts/operated` no existe (proyecto sin superficie), el paso se saltea.

## Uso directo

```sh
./scripts/operated                      # todas las superficies
./scripts/operated --surface tasks      # una
./scripts/operated --min 90             # umbral propio
./scripts/operated --verbose            # detalle por criterio
./scripts/operated --json               # para máquinas
```

## Prueba del propio cálculo

`scripts/operated.test` prueba 10 casos, incluidos los que importan:

- un journey declarado pero **inexistente** no cuenta;
- un journey que existe pero **no nombra** el criterio da 50.0, no 100.0;
- un criterio sin entrada en `## Journeys` cuenta como no cubierto;
- el nivel `unit` no entra en el denominador;
- sin criterios de UI no se inventa métrica;
- la superficie explícita manda sobre el nombre del archivo.

Si tocás `operated.py`, corré `./scripts/operated.test`.

## Variables

| Variable | Default | Para qué |
| --- | --- | --- |
| `OPERATED_CARDS` | `docs/cards` | directorio de tarjetas |
| `OPERATED_THRESHOLD` | `80` | umbral de superficie operada |
