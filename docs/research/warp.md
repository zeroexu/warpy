# Investigación: qué es Warp y qué tomamos

> Fecha de la investigación: 2026-11-27. Fuentes al final.

## Qué es Warp hoy

Warp se presenta como un **agentic development environment**, no solo un terminal. En 2026 el
cliente es open source (crates de UI `warpui` bajo MIT; el resto del cliente AGPL v3), pero el
backend, la AI, los agentes cloud y Warp Drive siguen siendo propietarios. Está disponible en
macOS, Linux y Windows, y usa Rust con render acelerado por GPU.

## Catálogo de features

### Terminal y UX

- **Blocks**: cada comando es una unidad con salida, exit code, duración, timestamp e ID
  estable. Permite copiar solo la salida de un bloque, filtrar y navegar entre bloques.
- **Input editor**: entrada multilínea real, cursor por click, multiselección, undo/redo,
  edición tipo IDE.
- **Autocompletado**: rutas, subcomandos, flags y sugerencias basadas en historial.
- **Pestañas y paneles** (split vertical/horizontal), foco y resize independientes.
- **Command palette** para acciones, ajustes y comandos.
- **Temas** (YAML) y personalización de apariencia.
- **SSH** con shell integration remota; **subshells** y cambios de entorno.
- **Workflows** parametrizados y **Warp Drive** (sincronización y compartición).

### Editor y proyecto

- **Editor nativo** con syntax highlighting, tabs, find/replace, keybindings Vim y buffers
  compartidos (sincroniza cambios en disco).
- **File Tree / Project Explorer** con acciones de contexto: abrir en panel/pestaña, copiar
  ruta, crear archivo y adjuntar como contexto.
- **LSP**: hover, go-to-definition, referencias, diagnósticos y format-on-save para varios
  lenguajes.
- Apertura de archivos desde rutas en la salida o desde diffs de agentes.

### Notificaciones y atención

- Aviso cuando un comando termina después de N segundos o cuando pide contraseña, **solo si
  la app no está enfocada**.
- **OSC 9** (solo cuerpo) y **OSC 777** (título + cuerpo) para notificaciones desde scripts.
- **Agent notifications** para Warp Agent, Claude Code, Codex y OpenCode, categorizadas en
  **Complete**, **Request** (bloqueado esperando input) y **Error**.
- **Toasts** internos, **mailbox** de notificaciones y **badges/íconos por pestaña** con estado
  working/blocked/completed/errored y marca de no leído.

### AI y agentes

- **Active AI**: sugerencias contextuales, próximo comando, diffs para errores.
- **Agent Mode** multi-paso con aprobación.
- **MCP** para conectar herramientas y datos.
- **Cloud Agents (Oz)**: agentes en contenedores disparados por webhooks, cron o chat.

## Arquitectura

- Cliente Rust con UI propia y render GPU (`warpui`), no Electron.
- El cliente open source no incluye el backend de AI/cloud; un build propio sigue hablando con
  servicios de Warp para esas funciones.
- Configuración en `~/.warp/` (temas, settings.toml).

## Memoria: la evidencia

- Issue público con **3,2 GB con 6 pestañas** y comandos largos sobre SSH.
- Hilos de "memory leak" que crecen de ~80 MB a 1 GB+ con el tiempo.
- Un reporte de versión 2026.05 con consumo de **130 GB en 24 h**.
- Hay issues de seguimiento del propio equipo reconociendo el problema.

Conclusión: que sea Rust + GPU no garantiza bajo consumo. Un renderer propio, buffers grandes
y features de agentes pueden pesar más que el webview. Nuestro presupuesto tiene que medirse,
no asumirse.

## Qué tomamos

1. **Blocks** como unidad de comando (salida, exit code, duración, copia).
2. **Tabs/splits** y command palette.
3. **Editor + file tree** con foco en edición en contexto, no IDE completo.
4. **Taxonomía de atención**: Complete / Request / Error, con badge por pestaña y bandeja.
5. **OSC 9/777** y hooks de agentes como contrato de integración.
6. **Shell integration (OSC 133)** para saber cuándo empieza y termina un comando.
7. **Temas por tokens** y buena tipografía.

## Qué dejamos fuera (v1)

- AI propia, agentes cloud, MCP, Warp Drive, cuentas y colaboración.
- Renderer GPU propio: xterm.js + WebGL opcional alcanza para el MVP.
- Telemetría y cualquier llamada de red en background.

## Decisiones técnicas derivadas

### Tauri + xterm.js + portable-pty es viable

Hay proyectos que combinan exactamente Tauri 2, xterm.js y portable-pty para terminales
funcionales. El patrón es conocido: PTY en Rust, streaming por eventos, xterm en la webview.

### Tauri no es gratis en RAM

Benchmarks de 2026 muestran idle de ~142 MB (Tauri) vs ~149 MB (Electron) en la misma app, con
instaladores 100× más chicos. Otras fuentes exageran la diferencia. La conclusión honesta: Tauri
es más liviano que Electron, pero el webview del sistema impone un piso de ~120–180 MB.

### xterm.js exige disciplina

- El scrollback es el principal consumidor: ~34 MB por 5.000 líneas en un caso medido.
- El buffer de entrada tiene un tope duro de 50 MB; sin flow control, una salida rápida puede
  llegar ahí.
- Solución: scrollback 2.000 por defecto, batching, ring buffer y pausar la lectura del PTY
  cuando la UI se atrasa.

### Medición propia del scaffold

Con la app vacía (sin PTY todavía) en dev, el árbol warpy + WebKit midió **≈ 149 MB PSS**. Es
una línea base prometedora, aunque falta con terminales reales y en release.

### Terminales nativos tampoco son todos livianos

Comparaciones de 2026 ubican a GNOME Terminal ~150 MB y Ghostty ~300 MB en ciertos escenarios;
Alacritty es de los más livianos. Es decir: el objetivo <180 MB idle es realista para Tauri y
competitivo, aunque no sea el mínimo absoluto.

## Fuentes

- [Desktop Notifications — Warp Docs](https://docs.warp.dev/terminal/more-features/notifications)
- [Agent Notifications — Warp Docs](https://docs.warp.dev/agents/capabilities/agent-notifications/)
- [Built-in Code Editor — Warp Docs](https://docs.warp.dev/code/code-editor)
- [File Tree (Project Explorer) — Warp Docs](https://docs.warp.dev/code/code-editor/file-tree)
- [Warp Terminal](https://www.warp.dev/terminal)
- [Warp Guide 2026 — DeployHQ](https://www.deployhq.com/guides/warp)
- [Issue #4544: using too much memory (3.2 GB / 6 tabs)](https://github.com/warpdotdev/Warp/issues/4544)
- [Issue #2611: high memory usage](https://github.com/warpdotdev/Warp/issues/2611)
- [Issue 12154: high memory consumption](https://upd.dev/warpdotdev/warp/issues/12154)
- [Tauri vs Electron: 101x smaller installers, similar memory](https://tech-insider.org/tauri-vs-electron-2026/)
- [Tauri vs Electron vs WPF benchmark](https://dawloom.com/blog/tauri-vs-electron-vs-wpf-benchmark/)
- [xterm.js: buffer performance improvements (#791)](https://github.com/xtermjs/xterm.js/issues/791)
- [xterm.js: flow control](https://xtermjs.org/docs/guides/flowcontrol/)
- [Tauri terminal emulator example (xterm.js + portable-pty)](https://github.com/JayarOnde/Tauri_TerminalEmulator)
- [Building a terminal workstation with Tauri](https://2code.akr.moe/blog/building-a-terminal-workstation-with-tauri)
- [Ghostty vs Kitty vs WezTerm vs Alacritty (2026)](https://www.bitdoze.com/ghostty-vs-kitty/)
