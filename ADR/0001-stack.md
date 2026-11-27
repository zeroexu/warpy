# ADR-0001: Tauri 2 + React para un terminal con editor y RAM acotada

- **Estado:** aceptado
- **Fecha:** 2026-11-27
- **Decisores:** humano (dueño del producto)
- **Reemplaza a:** —

## Contexto

Queremos un terminal de escritorio inspirado en Warp con cuatro requisitos propios:

1. **Sin telemetría.** Ningún dato sale de la máquina sin acción explícita.
2. **Avisos de atención.** Cuando una sesión termina o espera input, notificación del sistema
   y estado visible en la pestaña, con muchas sesiones abiertas.
3. **RAM acotada.** Warp reporta usos de 3,2 GB con 6 pestañas y fugas que superan 1 GB; el
   objetivo es un orden de magnitud menor con presupuesto verificado.
4. **Editor y árbol de archivos** integrados, como Warp, además de compatibilidad real con
   CLIs de agentes (Command Code, Claude Code, Codex, OpenCode).

El producto es, ante todo, un **PTY real** con una UI moderna encima. El render, el editor y
los avisos no pueden comprometer la fidelidad del terminal ni la memoria.

## Decisión

Construir la v1 con **Tauri 2**, **React 19 + TypeScript + Vite**, **xterm.js** y
**portable-pty**, con el núcleo de dominio en Rust.

- **Rust** es dueño de procesos, PTY, sesiones, buffers, filesystem y notificaciones.
- **La webview del sistema** es solo presentación y consume DTOs por IPC.
- **Una sola webview** para toda la app; pestañas y paneles se renderizan dentro.
- **xterm.js** renderiza el terminal; el scrollback se acota y hay flow control.
- **CodeMirror 6** para el editor: suficiente para editar en contexto, mucho más liviano que
  Monaco.
- **Linux primero**; la arquitectura se mantiene portable a macOS y Windows.

## Alternativas consideradas

| Alternativa | Por qué no |
| --- | --- |
| Forkear el cliente open source de Warp (Rust + GPUI) | Arrastra un framework de UI gigante, el producto AI/cloud y una arquitectura pensada para otro roadmap. Empezaríamos pagando complejidad que no queremos. |
| Electron + node-pty + xterm.js | Baseline de RAM de Chromium embebido; contradice el requisito 3. |
| Rust nativo con egui + alacritty_terminal | La menor RAM (~60–100 MB), pero el editor, el árbol de archivos, el LSP, la accesibilidad y la internacionalización cuestan mucho más y la UX queda lejos de Warp. Se conserva como plan B. |
| Usar WezTerm o Ghostty como base | Excelente núcleo de terminal, pero no ofrecen la capa de editor/árbol/notificaciones que es el producto; integrarlos es más trabajo que Tauri con xterm.js. |
| Construir sobre VTE/GTK | UI nativa Linux razonable, pero el editor y el ecosistema web quedan fuera de alcance y el código se ata a Linux. |

## Consecuencias

- **Positivas:** entrega rápida de terminal + editor + file tree; núcleo aislado y testeable en
  Rust; sin backend ni cuentas; el costo por terminal está bajo nuestro control; si la
  webview no alcanza el presupuesto de memoria, se reemplaza solo la capa de UI.
- **Negativas:** el webview del sistema marca un piso de RAM (~120–180 MB idle); la
  consistencia visual entre plataformas depende de WebKit/Edge; hay que cuidar el throughput
  de xterm.js con salidas enormes.
- **Neutras:** la app se distribuye como binario Tauri; la firma y el empaquetado llegan en la
  fase de distribución, no en el MVP.

## Verificación

- `./scripts/check` verde desde el primer día (Rust + TypeScript + tokens + i18n).
- Presupuesto de memoria de `ADR/0002` medido con el arnés de `docs/memory.md`.
- Un cambio de stack o de motor de render exige un ADR nuevo, no un refactor silencioso.

## Referencias

- `ADR/0002-local-first-memory-budget.md`
- `ARCHITECTURE.md`
- `docs/product.md`, `docs/roadmap.md`
- `docs/research/warp.md`
