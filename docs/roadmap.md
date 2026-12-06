# Roadmap

> Orden de slices. Una a la vez; cada una nace de `develop` en `slice/<CARD>-<slug>` y se
> mergea con evidencia. Los IDs son estables aunque cambie el alcance.

## M0 — Scaffold (hecho)

- Fábrica, arquitectura, ADRs, producto y roadmap.
- Toolchain Tauri + React + Vitest + Playwright + Rust.
- `./scripts/check` verde.

## M1 — Terminal

### CARD-0001 — Panel de terminal con PTY real

Resultado: abrís la app, tenés una shell real y podés escribir y ver salida.

Gate: `check` verde, contrato de PTY, journey de UI con adaptador falso, memoria idle medida.

### CARD-0002 — Pestañas y splits

Resultado: varias sesiones en la misma ventana, con foco y resize independientes.

Gate: journey de crear/cerrar/cambiar pestaña; el costo marginal por terminal entra en el
presupuesto.

Tarjeta: `docs/cards/CARD-0002-tabs-and-splits.md` (intake 2026-11-29, pendiente de aprobación).

### CARD-0003 — Bloques de comando

Se parte en dos por `SLICING.md` §1 («una sola intención»): el parser en el núcleo y la UI
de bloques son superficies distintas y se verifican distinto.

- **CARD-0003a — Parser OSC 133 en el núcleo.** Resultado: el núcleo segmenta la salida en
  bloques (prompt / comando / salida / exit code) sin que la UI parsee bytes.
  Gate: unit del parser (con y sin OSC 133, exit codes) + contract con shell real que emite
  OSC 133. Tarjeta: `docs/cards/CARD-0003a-osc133-parser.md`.
- **CARD-0003b — Bloques de comando en la UI.** Resultado: cada comando es un bloque visible
  con duración, exit code y copia de su salida.
  Gate: journeys de bloque/exit/copia/fallback sin OSC + AC de memoria.
  Tarjeta: `docs/cards/CARD-0003b-command-blocks-ui.md`.

## M2 — Atención

### CARD-0004 — Estado de atención y avisos

Se parte en dos: la política determinista (núcleo) y la superficie de avisos (UI).

- **CARD-0004a — Política de estados de atención.** Resultado: el núcleo deriva
  `running`/`waiting_input`/`done`/`error` de señales de alta confianza.
  Gate: unit de la política + contract de señales. Tarjeta:
  `docs/cards/CARD-0004a-attention-policy.md`.
- **CARD-0004b — Badges de pestaña y aviso del sistema.** Resultado: la pestaña indica el
  estado y avisa si no está enfocada, con fallback a badge.
  Gate: journeys de badge/no leído/aviso/fallback + latencia ≤ 1 s medida. Tarjeta:
  `docs/cards/CARD-0004b-attention-ui.md`.

### CARD-0005 — `warpy notify` y hooks de agentes

Resultado: un agente puede declarar "necesito input" o "terminé" sin OSC.

Gate: contract del socket (llega la señal, sin app falla limpio, kind inválido rechazado);
regla de dependencia sin red; procedimiento manual con un hook real documentado. Tarjeta:
`docs/cards/CARD-0005-warpy-notify.md`.

## M3 — Workspace y editor

### CARD-0006 — Árbol de archivos

Resultado: panel lateral del `cwd` con lazy loading, abrir y crear archivos.

Gate: journey de navegación, límites de memoria con un repo grande, watcher solo de lo visible.

### CARD-0007 — Editor CodeMirror

Resultado: abrir, editar y guardar con tabs y dirty state.

Gate: journey de edición/guardado, manejo de conflicto en disco, límite de memoria.

## M4 — Pulido y distribución

- Temas y ajustes persistentes.
- Buscador de scrollback e historial.
- i18n completo.
- Empaquetado `.deb`/AppImage y firma.

## Deudas explícitas

- Journey end-to-end del binario nativo (Tauri WebDriver) — hoy el journey corre la webview en
  Vite con IPC falso; el PTY real se cubre con contract tests.
- Cobertura Rust (`cargo llvm-cov`).
- Medición automática de memoria en CI (requiere display).
