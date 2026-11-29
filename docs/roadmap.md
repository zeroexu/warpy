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

Resultado: cada comando es un bloque con duración, exit code y copia.

Gate: OSC 133 integrado; contract test con shell real; un bloque copia solo su salida.

## M2 — Atención

### CARD-0004 — Estado de atención y avisos

Resultado: la pestaña indica `running`/`waiting_input`/`done`/`error`; aviso del sistema si no
está enfocada.

Gate: unit de la política, contract de señales, journey de badge/no leído, latencia ≤ 1 s
medida.

### CARD-0005 — `warpy notify` y hooks de agentes

Resultado: un agente puede declarar "necesito input" o "terminé" sin OSC.

Gate: socket local, pruebas con Claude Code y Command Code documentadas, cero red.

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
