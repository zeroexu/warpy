# Estado y continuidad

> Documento para retomar el proyecto en una sesión nueva, por una persona o por un agente.

## Cómo retomar

1. Leer, en este orden:
   - `ARCHITECTURE.md` (qué es el sistema y qué no se negocia)
   - `docs/product.md` y `docs/roadmap.md` (qué se construye y en qué orden)
   - `CONVENTIONS/tauri.md` (cómo se organiza el código)
2. `git log --oneline` para ver el último punto de partida.
3. Verificar el árbol:

   ```bash
   ./scripts/check
   ```

4. Leer la tarjeta en curso y su `## Estado`.
5. Continuar desde el "Próximo paso".

## En curso

- **CARD-0002** (pestañas y splits) **REABIERTA: en `wip`** (2026-12-05), rama
  `slice/CARD-0002-panes-tabs`. La verificación ronda 2 **rechazó**.
  - **El gate estaba verde y el producto roto.** `check --full` pasó (28 tests, 7 journeys,
    `operated=100.0`) y aun así las pestañas **no crean sesión propia**: hay una sola
    `TerminalView` compartida (`WorkspaceView.tsx:170`; `sessionKey` siempre `0`).
  - **D2:** AC-2, AC-3 y AC-5 incumplidos. Operado: con 2 pestañas hay 1 solo textbox y `hola`
    y `dos` aparecen en ambas.
  - **D3:** el journey de tabs estaba derivado de la implementación (`tabs.spec.ts:23-31`); su
    `.not.toContain("dos")` es vacua y pasa sobre el producto roto.
  - **D4:** AC-6 cuenta pestañas como sesiones; el error se setea en la UI, no viene del núcleo.
  - **D5:** AC-7 hay que **re-medir** después del fix (hoy «6 terminales» = 1 sesión).
  - Tip rechazado: `38753aa`. Evidencia: `artifacts/verify/CARD-0002-tabs-and-splits-38753aa*.json`.
  - Detalle completo y runbook: `docs/cards/CARD-0002-tabs-and-splits.md` § «Verificación
    independiente (ronda 2)» y § «Runbook de reparación». Paquete: `docs/review-packet.md`
    § «CARD-0002 — Ronda 2».
  - La higiene de la fábrica ya está en la rama (merge de `develop`, commit `b6b2d3a`), así que
    `scripts/verify`, `card-check` y `operated` funcionan ahí.
  - **Confirmado en la sesión del 2026-12-05** (al revisar la actualización de la fábrica):
    `./scripts/check` y `./scripts/check --full` siguen **verdes** (28 tests, 11 Rust, 7
    journeys, cobertura 98.85% leída del JSON de Vitest, `operated=100.0` excluyendo CARD-0002
    por estar en `wip`). El defecto D2 **sigue vivo**: el journey de tabs es todavía el débil.
    Los 7 self-tests de `scripts/*.test` pasan.
- **CARD-0001** (panel de terminal con PTY real) **`done`**, mergeada a `develop`
  (2026-11-29, `7df9fba`). Ronda 2 conforme: D1/D2/D3 mueren, AC-1..AC-4 operados, AC-5 con
  compositing off (`ADR/0003`, 159.0 MB).

## Fábrica sincronizada (2026-12-05)

El repo `~/Github/software-factory` avanzó con tres fixes que la sincronización con warpy
destapó (`b16d7eb`). Estado en este repo:

- **Ya presentes y verdes:** los scripts `check`, `card-check`, `operated`, `verify`, `route`,
  `ratchet` y `criteria-review` coinciden con las plantillas nuevas. `check` acepta el JSON de
  Jest/Vitest y lee el exit real de la cobertura (no el de `tee`); `operated` solo cuenta
  slices **cerradas** y reporta las abiertas aparte. `JOURNEYS.md` tiene el nivel `manual`.
- **Sincronizado en esta sesión** (huecos que quedaban):
  - `docs/card.md`: `manual` y `métrica` en el enum de nivel/oráculo.
  - `.commandcode/commands/hito.md`: paso `criteria-review` por tarjeta antes de aprobar.
  - `docs/check.md`: sección de `card-check` y `check.test`, y contrato de cobertura con JSON.
  - `.commandcode/hooks/criteria-review.sh` + cableado en `settings.json` (advisory).
- **Pendiente de sincronizar** (menor, no bloquea): `.commandcode/commands/bootstrap.md`
  (la fábrica lo tiene; warpy se creó sin él), y el `bootstrap.sh` de la fábrica tiene un
  cambio de `.gitignore` sin commitear (`test-results/`, `playwright-report/`, `.vite/`).

## Próximo paso

**Reparar CARD-0002** siguiendo el runbook de su tarjeta. Orden obligatorio: **primero el
journey, después el fix** — al revés se escribe el test contra la implementación, que es D3.

1. Reproducir el defecto a mano (`VITE_IPC=fake`, `echo hola`, «New tab», contar textboxes).
2. Endurecer `tests/journeys/tabs.spec.ts`: exigir 2 inputs, escribir en `.nth(1)`, afirmar
   que `dos` no aparece en `.nth(0)`, y para AC-5 que la pestaña restante **responde**.
3. Confirmar que el journey nuevo **falla** con el código actual (esa salida es la evidencia
   de la mutación).
4. Aplicar el fix: `key` por pestaña+pane (mínimo imprescindible), `sessionKey` real, y
   `terminal_close` al cerrar pestaña.
5. `./scripts/check --full`, re-medir AC-7, y volver a verificar:
   `./scripts/verify CARD-0002-tabs-and-splits --model <otro modelo>`.
6. Pasar a `qa` solo con veredicto `0` (mergear) o `2` (revisar). **No mergear en `rechazar`.**

Después del merge: intake de **CARD-0003** (bloques de comando / OSC 133).
Deudas declaradas, no bloquean:
  - Cobertura del diff estructural en UI React (CARD-0001 y CARD-0002); atacar en una slice de
    testing (component tests + journey instrumentation).
  - Journey del binario nativo (Tauri WebDriver) — slice de infraestructura de test.

## Definición de hecho

Una tarea está terminada cuando: `./scripts/check` verde, criterios de aceptación marcados,
evidencia linkeada y, si cambió una decisión estructural, ADR escrito.

Si algo no se puede verificar (p. ej. notificaciones del sistema en CI), se dice
explícitamente y se registra como deuda con dueño.

## Pendiente / fuera de alcance

- Journey del binario nativo (Tauri WebDriver) — deuda de infraestructura de test.
- Escenario de salida grande (10 MB) medido cualitativamente en CARD-0001; falta medirlo de
  forma numérica como escenario de `docs/memory.md`.
- Cobertura Rust (`cargo llvm-cov`).
- Firma y empaquetado (`.deb`, AppImage) — fase de distribución.

## Línea base de memoria

- 2026-11-27, scaffold en dev (Vite + `target/debug/warpy`, sin PTY): **≈ 149 MB PSS** para el
  árbol app + WebKit. Entra en el presupuesto de 180 MB.
- 2026-11-27, CARD-0001 en release (`npx tauri build --no-bundle`), idle 30 s con una
  terminal: **162.5 MB PSS** (≤ 180). En dev la misma escena da 198.8 MB por Vite/HMR.
- 2026-11-29, CARD-0001 re-verificada en release, idle 30 s, una terminal. La variable
  determinante es el **compositing**: con compositing on **182.3 MB** (`:0`) / ~198.6 MB
  (`Xephyr`) → no cumple; con `WEBKIT_DISABLE_COMPOSITING_MODE=1` **~156–157 MB** → cumple.
  El delta está en `WebKitWebProcess`. No lo explica la versión de WebKit.
- 2026-11-29, CARD-0002 (pestañas/splits) en release con compositing off, 3 corridas:
  **1 terminal idle 161.8 MB** · **6 terminales con scrollback lleno (2.100 líneas c/u)
  187.2–188.1 MB** · **costo marginal ~5.1–5.2 MB por terminal**. Presupuesto de `ADR/0002`:
  ≤ 400 MB y ≤ 30 MB marginal → cumple con margen.
- Detalle y desglose: `docs/memory.md`.

## Entorno

- Linux (WebKitGTK 4.1 **2.52.6**, libsoup 3). Al medir AC-5, registrar el modo de
  **compositing** del entorno: es la variable que mueve el PSS ~25–40 MB.
- Rust 1.99 y Node 24 en la máquina de desarrollo.
- `NODE_ENV=production` está seteado en el entorno: `npm i -D` omite devDependencies.
  Usar siempre `npm install --include=dev`.
- No hay daemon `notify-send` verificado todavía; las notificaciones se validan en CARD-0003.
