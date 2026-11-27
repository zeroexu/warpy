---
name: software-factory
description: Operar un proyecto con slicing vertical, branching síncrono, un único comando de verificación y verificación independiente. Usar cuando el proyecto tenga FACTORY.md, ARCHITECTURE.md, QUALITY.md o una carpeta cards/.
---

# Software factory

Este proyecto se trabaja con los contratos de `FACTORY.md`. Leelos antes de actuar:
`ARCHITECTURE.md` (qué no se negocia), `CONVENTIONS/tauri.md` (cómo se organiza el código),
`SLICING.md` (qué es una slice), `BRANCHING.md` (cómo se integra) y `QUALITY.md` (cómo se
verifica).

## Antes de tocar código

1. Rehidratá: `board status --json` si hay tablero; si no, `git status` + `git log` +
   `docs/estado.md`.
2. Abrí la slice en curso y leé `## Estado` y los criterios de aceptación.
3. Si no hay criterios aprobados, no implementes: ayudá a escribirlos y pedí aprobación.
4. Elegí la rama de la slice (`slice/<CARD>-<slug>`) derivada de `develop`.

## Loop de trabajo

```text
implementar lo mínimo de la slice
  -> ./scripts/check                (código: tests, tipos, lint, build, arquitectura)
    -> si hay superficie operable: escribir el journey del criterio
      -> ./scripts/check --full     (producto: la app real, operada)
        -> si falla: leer el bundle de fallo (artifacts/journeys/), corregir la causa
          -> exploratoria: intentar romper el flujo
            -> registrar evidencia (comando, resultado, sha, bundles)
              -> entregar a verificación (nunca cerrar a done)
```

## Journeys

Si la slice toca una superficie que un humano usaría:

1. Leé `JOURNEYS.md` y `CONVENTIONS/e2e-web.md`.
2. Escribí **un journey por criterio de UI**, derivado del criterio, no del código.
3. Afirmá un **O1**: postcondición observable en vocabulario de usuario.
4. Selectores por rol y nombre (`getByRole`), centralizados en `tests/selectors/`.
5. Sin `sleep`, sin `retries`, con datos sembrados e instancia efímera.
6. Si un journey falla, el bundle es la fuente de verdad: trace, screenshot, consola, red.
7. **No debilites una aserción para que pase.** Si el criterio estaba mal, cambia el criterio
   y vuelve a `todo`.
8. Si no podés verificar algo (usabilidad real, juicio estético), decilo; no lo disfraces de
   verde.

Un test que solo verifica que un componente renderiza **no** cubre un criterio de interacción.
Ese es el error que deja el flujo roto con el gate en verde.

## Exploratoria

Antes de entregar, operá el flujo como usuario y tratá de romperlo: doble submit, atrás,
recarga a mitad de camino, viewport angosto, idioma cambiado, datos vacíos. Todo defecto se
arregla o se anota con repro; cada hallazgo debería dejar un check nuevo (journey o
invariante). Una exploratoria sin salida es tiempo perdido.

## Reglas duras

1. Una slice a la vez; no abras otra rama.
2. No edites `status` a mano ni muevas archivos con `mv` si hay tablero.
3. No uses `--force` para saltear un gate.
4. No escribas números de cobertura o tests a mano.
5. No te apruebes a vos mismo: la verificación es independiente.
6. Si falta información, mové la slice a `blocked` con una pregunta concreta y pará.
7. Si la slice pasa de 3 iteraciones o cruza una frontera, partila o convertila en spike
   (`SLICING.md` §5).
8. Si una decisión es estructural, escribí el ADR antes de implementar.

## Cierre

- `## Estado` actualizado: hecho, falta, próximo paso, archivos tocados.
- Commit y push de la rama.
- Evidencia linkeada y `check` verde.
- Entregar a `qa`; no cerrar.

## Subagentes

Antes de invocar un subagente, prependé `docs/prompts/subagent-preamble.md` a su prompt.
Un subagente:

- **no tiene permisos destructivos**: no borra, no mueve archivos, no reescribe historia, no
  toca `.git/` ni rutas del sistema;
- donde el loop principal pediría confirmación, **falla cerrado** (deny);
- debe reportar en su resultado cualquier operación denegada, con comando y motivo.

No delegues operaciones destructivas: hacelas en el loop principal, donde el humano ve el
prompt. Si el subagente reporta un bloqueo, no lo reintentes a ciegas: resolvelo vos o pedí
confirmación.

## Referencias

- Proceso: `FACTORY.md`
- Slices: `SLICING.md`
- Calidad: `QUALITY.md`
- Integración: `BRANCHING.md`
