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

- **CARD-0001** (panel de terminal con PTY real) implementada en
  `slice/CARD-0001-pty-pane`. Ronda 1 rechazó por D1/D2/D3; corregidos. **Ronda 2 ejecutada**
  (2026-11-29, tip `564936c`): gates y CI verdes, D1/D2/D3 mueren, AC-1..AC-4 operados y
  conformes. **Queda abierto:** AC-5 no cumple (~182 MB > 180) y la cobertura del diff es
  ~3.4 %. Ver `docs/review-packet.md` § «Ronda 2» → «Pendiente del humano».

## Próximo paso

- **Decisión del humano** sobre los dos puntos abiertos de CARD-0001:
  1. AC-5: depende del **compositing** del webview, no de la versión de WebKit. Con
     compositing on: ~182 MB (`:0`), ~199 MB (`Xephyr`) → no cumple. Con compositing off:
     ~156–157 MB → cumple. Fijar el modo de medición (y si la app lo fija) con ADR.
  2. Cobertura del diff (~3.4 %, umbral UI 70/60): aceptar con deuda o rechazar para agregar
     tests de `TerminalPane`/IPC.
- Si se resuelve: merge a `develop` y `done`. Después, intake de CARD-0002 (pestañas múltiples).
- Deuda declarada: journey del binario nativo (Tauri WebDriver) queda para una slice de
  infraestructura de test.

## Definición de hecho

Una tarea está terminada cuando: `./scripts/check` verde, criterios de aceptación marcados,
evidencia linkeada y, si cambió una decisión estructural, ADR escrito.

Si algo no se puede verificar (p. ej. notificaciones del sistema en CI), se dice
explícitamente y se registra como deuda con dueño.

## Pendiente / fuera de alcance

- Journey del binario nativo (Tauri WebDriver) — deuda de infraestructura de test.
- Escenarios de memoria de 6 pestañas y salida grande (CARD-0002+).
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
- Detalle y desglose: `docs/memory.md`.

## Entorno

- Linux (WebKitGTK 4.1 **2.52.6**, libsoup 3). Al medir AC-5, registrar el modo de
  **compositing** del entorno: es la variable que mueve el PSS ~25–40 MB.
- Rust 1.99 y Node 24 en la máquina de desarrollo.
- `NODE_ENV=production` está seteado en el entorno: `npm i -D` omite devDependencies.
  Usar siempre `npm install --include=dev`.
- No hay daemon `notify-send` verificado todavía; las notificaciones se validan en CARD-0003.
