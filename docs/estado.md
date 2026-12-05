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

- **CARD-0001** (panel de terminal con PTY real) **`done`**, mergeada a `develop`
  (2026-11-29, `7df9fba`). Ronda 2 conforme: D1/D2/D3 mueren, AC-1..AC-4 operados, AC-5 con
  compositing off (`ADR-0003`, 159.0 MB).
- **CARD-0002** (pestañas y splits) **en `qa`**, rama `slice/CARD-0002-panes-tabs`, PR #3
  abierto y `MERGEABLE`. Implementada y verificada; **falta la decisión del humano**.
  - Tip: `17ba8d8`. `check --full` verde (28 tests + 7 journeys); CI `check` y `journeys`
    verdes (journeys forzados por `workflow_dispatch`).
  - Verificación independiente (ronda 1) encontró **D1** (el `aria-valuenow` del separador
    llevaba un contador local desacoplado del modelo); **corregido** en `23d7c62` con journey
    endurecido y mutación confirmada.
  - Paquete: `docs/review-packet.md` § «CARD-0002 — Ronda 1».
  - Único archivo sin trackear: `.commandcode/taste/` (local, no versionado).

## Próximo paso

- **Decidir (humano) los dos puntos de proceso** del paquete de CARD-0002 antes de mergear:
  1. **CI**: `journeys` es opt-in en PR (etiqueta `journeys`, `workflow_dispatch` o push). Un
     PR puede mergearse con journeys sin correr. ¿Hacerlo obligatorio en todo PR o exigirlo
     por protección de rama?
  2. **Cobertura del diff** (~9 %, React no instrumentado por V8): aceptar como deuda (igual
     que CARD-0001) o pedir tests de componente.
- Si se decide mergear: squash de PR #3 a `develop`, tarjeta a `done`, actualizar `lanes.md`
  (2 slices verdes en la categoría "terminal PTY") y este archivo.
- Después: intake de **CARD-0003** (bloques de comando / OSC 133).
- Deudas declaradas, no bloquean:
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
