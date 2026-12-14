# CARD-0001: Panel de terminal con PTY real

> **Slice:** done · **Aprobada:** sí · **Rama:** `slice/CARD-0001-pty-pane`

## Hipótesis

Si el PTY y el render funcionan con fidelidad en una sola sesión, el resto del producto
(pestañas, avisos, editor) se puede construir encima sin tocar el núcleo. Es la slice que
prueba la arquitectura y el presupuesto de memoria.

## Alcance

- Comando Rust `terminal_spawn` que abre el shell del usuario con `TERM=xterm-256color`.
- Streaming de salida del PTY a la UI en lotes, con un **ring buffer de 2 MiB** por sesión.
- **Flow control**: pausar la lectura del PTY si la UI acumula backlog; reanudar con ack.
- `terminal_write`, `terminal_resize`, `terminal_close`.
- Panel React con **xterm.js** (+ fit addon), scrollback **2.000 líneas**.
- Layout mínimo de la app: barra de pestaña (una), panel y barra de estado.
- Tests Rust de dominio y contrato de PTY; test TS del límite de scrollback; journey de la UI
  con adaptador IPC falso.

## Fuera de alcance

- Pestañas múltiples y splits (CARD-0002).
- Bloques y OSC 133 (CARD-0003).
- Notificaciones y detección de atención (CARD-0004).
- Editor y árbol de archivos (CARD-0006/0007).
- Temas configurables, i18n completo y empaquetado.

## Criterios de aceptación

Cada criterio declara nivel y oráculo (`SLICING.md` §3, `JOURNEYS.md` §1–§2).

- [x] AC-1 (nivel: contract · oráculo: estado) Al spawnear `$SHELL`, escribir `echo hola`,
      la salida contiene `hola` y el proceso reporta exit code 0.
- [x] AC-2 (nivel: unit · oráculo: invariante) El ring buffer nunca supera 2 MiB: al recibir
      más datos, descarta lo más viejo y conserva el orden del resto.
- [x] AC-3 (nivel: unit · oráculo: invariante) El session manager rechaza la sesión 13 con
      `CommandError::TooManySessions`.
- [x] AC-4 (nivel: journey · oráculo: estado) En la UI, escribir `echo hola` en el panel
      muestra `hola` en el terminal y el panel queda enfocable y redimensionable.
- [x] AC-5 (nivel: manual · oráculo: métrica) Con la app idle y una terminal, el **PSS** del
      árbol de procesos es ≤ 180 MB, medido con `docs/memory.md`.

## Journeys

- AC-4 → `tests/journeys/terminal-pane.spec.ts` — afirma que el texto escrito termina
  renderizado en el panel. El journey corre la webview en Vite con un **adaptador IPC falso**
  (PTY simulado); el PTY real se cubre con el contract test de AC-1.

> Deuda explícita: el journey del binario nativo (Tauri WebDriver) queda para una slice de
> infraestructura de test; se registra en `docs/estado.md`.

## Incógnitas

- Throughput real de eventos Tauri con salidas de decenas de MB: medir en esta slice.
- Piso de PSS de WebKitGTK en esta máquina: la línea base del scaffold dio ≈ 149 MB; confirmar
  con el PTY real y en release.
- Comportamiento de `portable-pty` con resize y señales en Linux: contract test.

## Riesgo

- **Medio.** Es la primera integración real; un error de diseño en el borde IPC se paga en
  todas las slices siguientes. Mitigación: contrato de PTY y tests de límites antes de la UI.

## Evidencia

- `./scripts/check --full` → **verde** (tests, typecheck, lint, build, arquitectura, cobertura
  y journeys). Reporte: `artifacts/journeys/report.json` (local, no versionado).
- **AC-1:** `cargo test --manifest-path src-tauri/Cargo.toml --test pty_contract` →
  `spawn_echo_hola_and_exit_zero ... ok` (shell real, `TERM=xterm-256color`, exit code 0).
- **AC-2:** `cargo test ... flow_control` → `ring_buffer_never_exceeds_two_mib_and_keeps_order`
  y casos de wrap-around ... ok.
- **AC-3:** `... session_manager::tests::rejects_session_13_with_too_many_sessions` y
  `apps::commands::tests::too_many_sessions_maps_to_command_error` ... ok.
- **AC-4:** `npx playwright test` → `AC-4 ... 1 passed`. Captura del panel con PTY real en
  release (bash prompt y estado «En ejecución»).
- **AC-5:** PSS release idle, 30 s, una terminal. Medición inicial el 2026-11-27 con
  compositing heredado: **162.5 MB**. Re-verificado el 2026-11-29: con compositing activo el
  árbol daba 181–199 MB (no cumplía); se fijó compositing off en el binario (`ADR-0003`) y se
  re-midió con entorno limpio: **159.4 / 159.0 / 159.0 → mediana 159.0 MB ≤ 180**. Desglose:
  warpy ~52 · WebKitWebProcess ~82 · WebKitNetworkProcess 16.7 · bash 6.4. Arnés de
  `docs/memory.md` sobre `target/release/warpy` (`npx tauri build --no-bundle`).
- **sha:** `08bf4f6` (implementación de la slice).
- **Ronda 1 de verificación independiente:** **rechazada** por D1/D2/D3
  (`docs/review-packet.md`). Correcciones aplicadas y re-verificadas con mutación:
  - **D1/AC-2:** el test ahora afirma `OUTPUT_RING_BYTES == 2 MiB` y usa esa constante;
    mutar el producto a 1 MiB deja el test **rojo**.
  - **D2/AC-3:** el test usa literales `12`/`13` en vez de escalar con `MAX_SESSIONS`;
    mutar `MAX_SESSIONS = 13` deja el test **rojo**.
  - **D3/AC-4:** el journey compara texto crudo (`expect.poll` + `toContain("\nhola\n")`),
    sin la normalización de whitespace de `toContainText`; mutar la salida del fake deja el
    journey **rojo** con bundle de fallo.
- **Corrección de la ronda 1:** sha `c9f4ab5`.

## Estado

- **Hecho:** núcleo Rust del contexto `terminal` (entidades, errores, ring buffer de 2 MiB,
  control de flujo con high/low-water, puertos, `TerminalService` con límite de 12 sesiones,
  adaptador `portable-pty` y observador de eventos Tauri); comandos
  `terminal_spawn|write|resize|close|ack` con `CommandError` serializado; UI con xterm.js +
  fit addon, scrollback de 2.000 líneas, espejo accesible, panel enfocable/redimensionable y
  layout de barra de pestaña/panel/estado; tests Rust (unit + contract), test TS de scrollback
  y journey AC-4 con adaptador IPC falso; medición de PSS en release.
- **Falta:** journey del binario nativo (Tauri WebDriver), que queda como deuda de
  infraestructura. Deuda aceptada: cobertura del diff (~3.4 %) debajo del umbral de UI
  (decisión del humano, 2026-11-29); se ataca en una slice de testing, no bloquea esta.
- **Próximo paso:** ninguna acción en esta slice. Intake de CARD-0002 (pestañas múltiples).
- **Ronda 1:** rechazada por D1/D2/D3; corregidos y con mutaciones muertas. Vuelve a `qa`.
- **Ronda 2 (2026-11-29, tip `564936c`, verificador independiente):**
  - Gates: `./scripts/check` OK · `./scripts/check --full` OK · CI PR #1 `check`/`journeys`
    pass.
  - Mutaciones D1/D2/D3: **las tres en rojo** (D3 con bundle). Ronda 1 cerrada.
  - AC-1..AC-4: **conformes**. AC-4 operado a mano en release con PTY real (display X
    aislado): `echo hola`→`hola`, foco, resize por teclado/flechas, viewport 320 px,
    unicode, ANSI, 10 MB, `exit`→Terminado, `exec kill -9 $$`→Error.
  - **AC-5: depende del compositing.** Con compositing on: 182.3 MB (`:0`, mediana de 3) /
    ~198.6 MB (`Xephyr`) → **no cumple**. Con `WEBKIT_DISABLE_COMPOSITING_MODE=1`:
    ~156–157 MB → cumple. Causa: compositing del webview (`WebKitWebProcess`), **no** la
    versión de WebKit (2.52.6 es del 18/10, anterior a estas mediciones).
  - **Cobertura del diff: ~3.4 %** (real 10.55 % líneas con `--coverage.include='src/**'`);
    el 95 % del paquete es solo `scrollback.ts` + `memory.ts`. Debajo del umbral de UI.
  - Decisión humana (2026-11-29): compositing off en el producto (`ADR-0003`) y cobertura
    aceptada como deuda. Re-medido con el binario final: **159.4 / 159.0 / 159.0 → mediana
    159.0 MB ≤ 180** con entorno limpio. AC-5 **cumple**.
  - Detalle completo en `docs/review-packet.md` § «Ronda 2».
- **Revisión (CARD-0008, 2026-12-13):** el resizer de altura por pane (`terminal-resizer`) se
  retiró porque dejaba un área muerta debajo de la terminal; el panel se redimensiona con la
  ventana y con los separadores de split. El journey de AC-4 sigue rotulado `AC-4`.
- **Archivos tocados:** `src-tauri/src/{modules/terminal/**,apps/**,lib.rs}`,
  `src-tauri/tests/pty_contract.rs`, `src-tauri/Cargo.toml`, `src/shared/ipc/terminal.ts`,
  `src/features/terminal/**`, `src/app/App.tsx`, `src/main.tsx`, `src/i18n/locales/*.json`,
  `tests/fixtures/journey.ts`, `tests/selectors/terminal.ts`,
  `tests/journeys/terminal-pane.spec.ts`, `scripts/check`, `playwright.config.ts`,
  `vite.config.ts`, `docs/memory.md`, `docs/estado.md`.
- **Preguntas abiertas:** ninguna bloqueante.

## Estimación

M
