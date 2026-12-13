# Ratchet auditable

`scripts/ratchet` calcula el escalón de autonomía de cada categoría desde **evidencia
registrada**, en vez de leer un número que alguien escribió a mano en `docs/lanes.md`. Es la
pieza #3 de la revisión de mejoras, y el motor del ratchet de `FACTORY.md` §6.1.

## El problema

`FACTORY.md` §6.1 exige que el escalón se edite *"solo con evidencia"* y que el historial sea
*"auditable: se ve cuándo y por qué se promovió"*. Si alguien escribe `auto` a mano, no hay
forma de reconstruir por qué: es una opinión disfrazada de registro.

## La solución: un journal append-only

La evidencia va a `docs/ratchet.jsonl`, **una línea por slice verificada**:

```sh
./scripts/ratchet record \
  --category validacion-formulario --surface checkout \
  --card CARD-0007 --sha 3f2a1c9 --date 2026-12-04 \
  --verifier-conforme --operated 90
```

El tablero de `docs/lanes.md` se **deriva** de ese journal. Entonces:

- la promoción es un cálculo, no una decisión de memoria;
- la degradación por escape es automática (§6.1: *"sin discusión"*);
- cada cambio se puede reconstruir desde las líneas que lo causaron.

`--date` es obligatorio a propósito: la evidencia se **declara**, no se infiere del reloj.
Un journal con fechas implícitas no es auditable.

## El escalón es path-dependent

Esto es la parte que casi se implementa mal. El escalón depende del **orden** de los eventos,
no de los totales:

| Secuencia | Escalón |
| --- | --- |
| 5 verdes, después 1 escape | `humano` |
| 1 escape, después 5 verdes | `muestreo` |

Mismo conjunto de eventos, distinto resultado. Por eso el cálculo **simula la secuencia** en
orden, en vez de contar agregados. Un contador de "5 verdes, 1 escape" daría lo mismo en los
dos casos, y sería mentira.

Las reglas:

- arranca en `humano`;
- cada bloque de **N slices verdes consecutivas** sube **un** escalón (no dos: no se salta de
  `humano` a `auto`);
- un **escape** baja un escalón y corta la racha;
- nunca sale de `[humano, auto]`.

## Qué aplica y qué solo recomienda

| Movimiento | Quién | Por qué |
| --- | --- | --- |
| **Degradación** por escape | el cálculo, sin discusión | §6.1 lo declara automático |
| `humano` → `muestreo` | `ratchet promote` lo **recomienda** | mecánico, pero el tablero lo edita un humano |
| `muestreo` → `auto` | solo **recomienda** | §6.1 exige la aprobación humana de las muestras, y eso **no está en el journal** |

`promote` nunca edita `lanes.md`. Un ratchet que se autoasciende borra la auditoría, que es
justo lo que §6.1 pide preservar.

## Comandos

```sh
./scripts/ratchet record --category <c> --surface <s> --card <CARD> --sha <sha> --date <YYYY-MM-DD>
./scripts/ratchet show      # tablero calculado
./scripts/ratchet promote   # qué movimiento sostiene la evidencia y el tablero no refleja
./scripts/ratchet check     # ¿el tablero coincide con la evidencia?
```

| Exit | Significa |
| --- | --- |
| `0` | ok, o no hay nada que promover |
| `1` | `check`: el tablero no coincide con la evidencia |
| `3` | no se pudo leer el journal (corrupto o ausente) |

## `check` cierra el círculo

`./scripts/ratchet check` compara lo declarado en `lanes.md` contra lo calculado:

```text
ratchet: doc declara 'auto' pero la evidencia da 'humano'
ratchet: 1 discrepancia(s). El tablero se edita con evidencia, no a mano.
```

Es lo que convierte "auditable" en verificable: una fila del tablero que no la sostiene la
evidencia es un hallazgo, no una opinión. Conviene correrlo en `check --full` cuando el
proyecto usa carriles.

## Prueba del propio ratchet

`scripts/ratchet.test` prueba 10 casos: N verdes promueven, N-1 no; un escape corta la racha;
un escape degrada y `check` lo detecta; tablero coherente sale 0; categoría sin evidencia
arranca en humano; el journal es append-only; journal corrupto sale 3; registrar sin fecha
falla; y `show` deriva el escalón.

Si tocás `ratchet.py`, corré `./scripts/ratchet.test`.

## Variables

| Variable | Default | Para qué |
| --- | --- | --- |
| `RATCHET_JOURNAL` | `docs/ratchet.jsonl` | journal de evidencia |
| `RATCHET_LANES` | `docs/lanes.md` | tablero |
| `RATCHET_N` | `5` | slices consecutivas para promover |
