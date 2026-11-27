# warpy

Terminal de escritorio para desarrolladores que viven en CLIs de agentes (Command Code,
Claude Code, Codex, OpenCode). Nace de tres requisitos que Warp no cumple bien:

1. **Sin telemetría por defecto.** En v1 no hay analytics ni red en background. Si algún
   día hay telemetría, será propia, opt-in y con ADR.
2. **Avisos reales.** Cuando una terminal termina o espera input, te enterás por el sistema
   operativo y por la pestaña, aunque tengas diez sesiones abiertas.
3. **RAM acotada.** Presupuesto medido y verificado, no una promesa de marketing.

Además incluye lo que hace usable un terminal moderno: pestañas y paneles, bloques de
comando, buscador, temas, árbol de archivos del proyecto y un editor liviano.

## Estado

Scaffold. La arquitectura y las decisiones están escritas; la primera slice (PTY real +
panel de terminal) espera aprobación. Ver `docs/estado.md`.

## Stack

- **Tauri 2** (Rust + webview del sistema)
- **React 19 + TypeScript + Vite**
- **xterm.js** para el render del terminal
- **portable-pty** para el PTY real
- **CodeMirror 6** para el editor (no Monaco: pesa demasiado)
- Núcleo de dominio en Rust; la UI solo consume DTOs por IPC

Decisión completa: `ADR/0001-stack.md`. Presupuesto de memoria y no-telemetría:
`ADR/0002-local-first-memory-budget.md`.

## Documentos

| Archivo | Responde |
| --- | --- |
| `docs/product.md` | qué es, para quién, qué entra en cada fase |
| `docs/roadmap.md` | orden de slices y gates |
| `docs/research/warp.md` | qué hace Warp y qué tomamos/descartamos |
| `ARCHITECTURE.md` | módulos, flujos, memoria y reglas de dependencia |
| `FACTORY.md` | cómo circula el trabajo |
| `QUALITY.md` | cómo se decide que algo está bien |
| `docs/estado.md` | cómo retomar tras un corte |

## Requisitos (Linux)

- Rust estable, Node 22+, npm
- `libwebkit2gtk-4.1-dev`, `libsoup-3.0-dev`, `libappindicator3-dev`, `librsvg2-dev`,
  `patchelf`
- Para notificaciones: un daemon de notificaciones del escritorio (D-Bus)

## Puesta en marcha

```sh
npm install --include=dev
npm run tauri:dev
```

Verificación:

```sh
./scripts/check
./scripts/check --full
```

## No objetivos (v1)

- Asistente AI propio, agentes en la nube, colaboración o cuentas.
- Paridad de features con Warp.
- Windows/macOS antes de estabilizar Linux.
