# Workflow — el ritmo de la fábrica

> Cheat sheet operativo. El detalle vive en `FACTORY.md`; esto es lo que se hace cada día.

## El ciclo

Este es el ciclo **operativo**: los pasos que corrés, los gates y qué pasa si fallan. El
flujo **conceptual** —qué etapas existen y quién decide en cada una— vive en `FACTORY.md` §2.
No son dos versiones del mismo diagrama: acá está lo que se ejecuta, allá está el modelo de
quién hace qué y por qué.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 20, 'rankSpacing': 26}}}%%
flowchart TD
    HITO(["Hito"]) --> INTAKE["/hito descripción"]
    INTAKE --> CARDS["Tarjetas<br/>Slice: propuesta · Aprobada: no"]

    CARDS --> CC{"card-check<br/>estructura"}
    CC -- "hallazgo (exit 2)" --> CARDS
    CC -- ok --> CR["criteria-review<br/>advisory"]

    CR --> AP["HUMANO aprueba criterios<br/>Aprobada: sí"]

    AP --> ROUTE["route<br/>carril sugerido"]
    ROUTE --> NEXT["/next"]
    NEXT --> BR["rama slice/CARD-slug"]

    BR --> IMPL["Implementar<br/>solo los criterios"]

    IMPL --> CHECK{"check"}
    CHECK -- rojo --> IMPL
    CHECK -- verde --> FULL{"check --full<br/>journeys + superficie operada"}
    FULL -- rojo --> IMPL
    FULL -- verde --> EXPL["Exploratoria<br/>+ evidencia + sha"]

    EXPL --> VER{"verify CARD --model otro"}

    VER -- "rechazar (1)" --> IMPL
    VER -- "revisar (2)" --> HUM
    VER -- "mergear (0)" --> HUM
    VER -- "no verificable (3)" --> HUM

    HUM["HUMANO decide"]

    HUM -- rechazo --> IMPL
    HUM -- merge --> MERGE["squash a develop"]

    MERGE --> RAT["ratchet record"]
    RAT --> HITO

    RAT -. escape .-> DEG["degradar carril<br/>+ journey nuevo"]
    DEG --> HITO
```

Qué bloquea cada paso y qué pasa si falla:

| Paso | Comando | ¿Bloquea? | Si falla |
| --- | --- | --- | --- |
| Estructura de la tarjeta | `card-check` (hook `PostToolUse`) | **sí**, exit `2` | el agente corrige la tarjeta; cuesta 0 tokens |
| Criterio verificable | `criteria-review` | no, advisory | avisa; no frena (salvo `--strict`) |
| Carril sugerido | `route` | no, advisory | backend caído → carril humano y exit `3` |
| Código | `check` | **sí** | se arregla la causa, nunca el test |
| Comportamiento | `check --full` | **sí** | se lee el bundle antes de tocar nada |
| Verificación independiente | `verify` | **sí** | rechaza, escala, o es *no verificable* |
| Merge | humano | **sí** | auth, pagos, migración y borrado van siempre a humano |

Los códigos de salida que importan, porque aplanarlos es cómo un gate miente:

| Comando | Salidas | La distinción |
| --- | --- | --- |
| `route` | `0` · `3` | «no pude clasificar» (`3`) nunca se aplana a «va a auto» |
| `verify` | `0` · `1` · `2` · `3` | `3` es «no verificable»; no es lo mismo que «verifiqué y falla» |
| `operated` | `0` · `1` · `3` | sin superficie operable no inventa una métrica |
| `ratchet` | `0` · `1` · `3` | `1` es una fila del tablero que la evidencia no sostiene |

Los bucles de vuelta son **dos**, y no todos los rechazos cuestan lo mismo:

- **Gate rojo** → vuelve a implementar. Si el criterio estaba mal, vuelve a `todo` y necesita
  re-aprobación humana (`SLICING.md` §4).
- **Rechazo del verificador** → vuelve a `wip` con archivo y línea, el repro y el journey que
  lo habría atrapado. Un hallazgo no se arregla durante la verificación.
- **Escape** no es un camino de vuelta del flujo: es una deuda. Degrada el carril de esa
  categoría un escalón y obliga a abrir el journey que lo habría atrapado (`FACTORY.md` §6.1).

## Tabla de momentos

| Cuándo | Escribís | Qué pasa |
| --- | --- | --- |
| Definís un hito | `/hito <descripción>` | crea slices y tarjetas; **no codea** |
| Mientras escribís tarjetas | — | `card-check` valida estructura en el loop; `criteria-review` avisa si un criterio no es verificable |
| Revisás | leés las tarjetas | corregís criterios y alcance |
| Aprobás | `Aprobada: sí` en las MVP | habilitás el trabajo |
| Ordenás la cola | `./scripts/route --card <CARD>` | sugiere carril `auto`/`muestreo`/`humano`; no decide el merge |
| A trabajar | `/next` | toma la primera aprobada, crea la rama, implementa, verifica y entrega en `qa` |
| Terminó | `./scripts/verify <CARD> --model <otro>` | verificador independiente, reproducible y con sha |
| Decidís | merge o rechazo con nota | la siguiente nace de `develop` |
| Cerrás | actualizar `## Estado` + `./scripts/ratchet record …` | el estado y la evidencia quedan en el repo, no en la memoria |

## Verificar antes de entregar

Dos niveles, un comando:

```bash
./scripts/check          # ¿el código está bien?
./scripts/check --full   # ¿el producto funciona al operarlo?
```

- Si la slice toca una superficie que un usuario operaría, `--full` es **obligatorio** y hay
  un journey por criterio de UI (`JOURNEYS.md`).
- Si un journey falla, **leé el bundle** (`artifacts/journeys/`: trace, screenshot, consola,
  red) antes de tocar el test. El bundle dice qué pasó; el test solo dice que falló.
- Antes de entregar, **operá el flujo y tratá de romperlo**: doble submit, atrás, recarga a
  mitad de camino, viewport angosto, idioma cambiado, datos vacíos. Cada hallazgo deja un
  check nuevo o un defecto con repro.

## Los comandos

- `/bootstrap <nombre> <stack>` — crea un proyecto nuevo con `templates/bootstrap.sh` de la
  fábrica: copia el núcleo y el perfil, resuelve placeholders y deja `develop` (global).
- `/hito <descripción>` — intake: descompone un hito en slices sin escribir código.
- `/next` — arranca la próxima slice con `Aprobada: sí`.
- `/verify <CARD>` — verificación independiente; prefiere `scripts/verify`, que deja evidencia.

Y los ejecutables, que son los que producen la evidencia:

| Comando | Qué produce | Docs |
| --- | --- | --- |
| `./scripts/check` / `--full` | verde o rojo; con `--full`, journeys y superficie operada | `docs/check.md` |
| `./scripts/card-check` | hallazgo `archivo:línea: motivo` en una tarjeta | `docs/check.md` |
| `./scripts/criteria-review <CARD>` | ¿el criterio es verificable en su nivel? (advisory) | `docs/criteria-review.md` |
| `./scripts/route --card <CARD>` | carril sugerido según el riesgo | `docs/route.md` |
| `./scripts/verify <CARD> --model <otro>` | veredicto con evidencia y sha | `docs/verify.md` |
| `./scripts/operated` | `superficie=<s>: journeys=<n>, criterios_ui=<m> -> operated=<pct>` | `docs/operated.md` |
| `./scripts/ratchet record …` | una línea de evidencia en `docs/ratchet.jsonl` | `docs/ratchet.md` |

## Estado de una slice

Cada tarjeta lleva, debajo del título:

```text
> **Slice:** propuesta · **Aprobada:** no · **Rama:** —
```

- **Aprobar** es cambiar `Aprobada: no` por `sí`. Solo un humano lo hace.
- `/next` solo toma tarjetas con `Aprobada: sí` y sin rama abierta.
- Una tarjeta sin criterios verificables **no** está aprobada aunque diga que sí.

## Tus tres decisiones

1. **Aprobar criterios** de la slice.
2. **Decidir escaladas** (paquete de revisión).
3. **Autorizar lo irreversible**: deploy, migración, borrado, secreto, contrato público.

Todo lo demás es automático o lo puede hacer un agente.

## Modo autónomo (opcional)

Para correr sin aprobar cada paso, ver `AUTONOMY.md`: `defaultMode: yolo` con reglas `deny`
para lo irreversible y `ask` para lo destructivo. Yolo **no** ignora esas reglas; solo evita
las preguntas ordinarias.

## Reglas de commit

- **Nunca directo a `develop` ni a `main`**, ni siquiera documentos.
- Intake de un hito: rama `chore/intake-<hito>`.
- Trabajo de una slice: rama `slice/<CARD>-<slug>`.
- Merge solo con `check` verde y evidencia.
- Squash por defecto; el mensaje referencia la tarjeta.
- Push diario: la rama remota es el respaldo ante un apagón.

## Rituales

**Inicio de sesión:** `docs/estado.md` → tarjeta en curso → `git log` → próximo paso.

**Fin de sesión:** commit → push → actualizar `## Estado` (hecho, falta, próximo paso) →
liberar el lease si hay tablero.

**Después de un corte:** `docs/estado.md` o `board status` → tarjeta → journal/git log →
continuar. No releer todo.

**Después de un defecto escapado:** convertir el defecto en un check nuevo.

## Qué no hacer

- No aprobar y codear en el mismo paso.
- No mergear sin verificación independiente.
- No entregar una slice con UI sin `check --full` y sus journeys.
- No debilitar una aserción ni subir `retries` para que un journey pase.
- No empezar la slice siguiente sin cerrar la anterior.
- No usar `--force` para saltear un gate.
- No escribir números de cobertura o tests a mano.
- No commitear directo a `develop`, ni siquiera los docs del intake.

## Un hito, paso a paso

1. `/hito <descripción>` → tarjetas en `docs/cards/` y `docs/estado.md` actualizado.
2. Revisar las tarjetas y corregir criterios.
3. Commitear el intake en `chore/intake-<hito>` y mergear a `develop`.
4. Aprobar las MVP (`Aprobada: sí`).
5. `/next` → primera slice.
6. `/verify <CARD>` en una sesión nueva.
7. Mergear o rechazar.
8. Repetir con la siguiente slice.
