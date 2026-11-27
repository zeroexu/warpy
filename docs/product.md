# Producto — warpy

## Problema

Los desarrolladores que trabajan con CLIs de agentes pasan el día mirando terminales. Warp
modernizó esa experiencia, pero impone un costo que no queremos pagar: cuenta y backend,
telemetría, consumo de memoria alto y funciones que dependen de la nube.

Y hay un problema más concreto: con varias sesiones de agentes corriendo, **nadie te avisa
cuál terminó o cuál te está esperando**. Terminás saltando entre pestañas para descubrirlo.

## Propuesta

Un terminal local-first, liviano y consciente del estado de las sesiones:

- **Sin telemetría ni cuenta.** Funciona offline y nada sale de la máquina.
- **Atención visible.** Cada pestaña muestra si está trabajando, esperando input, terminó o
  falló. Si la app no está enfocada, notificación del sistema.
- **RAM acotada.** Presupuesto medido y gateado.
- **Editor y árbol de archivos** para editar en contexto sin abrir un IDE.
- **Compatible con agentes reales** porque es un PTY real: `TERM`, señales, colores, OSC y
  TUI funcionan igual que en cualquier terminal.

## Usuarios y trabajos

| Usuario | Trabajo |
| --- | --- |
| Dev con agentes | correr 4–10 sesiones y enterarse de cuál necesita atención |
| Dev de proyecto | mirar/editar un archivo del repo sin salir del terminal |
| Dev en servidores | usar SSH y herramientas TUI sin recortes de compatibilidad |
| Dev con varias shells | pestañas y paneles rápidos, sin pagar RAM por cada una |

## Diferenciadores

1. **Privacidad por diseño**, no por configuración.
2. **Estado de atención de primera clase**: señal → estado de pestaña → aviso del sistema.
3. **Presupuesto de memoria verificable** con escenarios y números.
4. **Integración con agentes por contrato**: hooks, OSC 9/777 y un socket local; nada de
   scraping de la UI.
5. **Editor suficiente**: CodeMirror 6, tabs, guardado, búsqueda; no un IDE.

## Alcance por fase

### Fase 1 — Terminal

- PTY real, shell por defecto, `TERM=xterm-256color`.
- Panel con xterm.js, resize correcto, scrollback acotado.
- Pestañas y splits.
- Bloques de comando: inicio/fin, duración, exit code y copia del bloque.
- Flow control ante salidas enormes.

### Fase 2 — Atención

- Parser OSC 133/9/777 y bell.
- Detección de prompt de contraseña.
- Estado por pestaña: `running`, `waiting_input`, `done`, `error`, con badge de no leído.
- Notificaciones del sistema con reglas: solo si la app no está enfocada; opción por tipo.
- Bandeja de avisos y toasts internos.
- Binario `warpy notify` + socket local para hooks.
- Recetas para Claude Code y Command Code.

### Fase 3 — Workspace y editor

- Árbol de archivos del `cwd`, lazy y virtualizado; watcher por directorio visible.
- Abrir/editar/guardar con CodeMirror 6; tabs y dirty state.
- Abrir archivos desde la salida del terminal (rutas detectadas).
- Búsqueda en archivos por nombre.

### Fase 4 — Pulido

- Temas (claro/oscuro, tokens), tipografías y tamaño.
- Buscador del scrollback, historial y autocompletado básico.
- Ajustes persistentes y presupuesto configurable.
- i18n español/inglés.
- Empaquetado Linux (`.deb`, AppImage) y firma.

## Modelo de atención

```text
running ──señal de fin──▶ done | error
   │                         │
   └──señal de input────────▶ waiting_input
```

- **Alta confianza:** OSC 133, OSC 9/777, bell, hook del agente.
- **Media:** prompt de contraseña en la cola de salida.
- **Baja (opt-in):** inactividad de salida con proceso vivo.
- El badge de no leído se limpia al enfocar; la notificación del sistema no se repite.

## Compatibilidad con agentes

- Cualquier CLI que corra en un PTY funciona (Command Code, Claude Code, Codex, OpenCode,
  Aider, etc.).
- `TERM=xterm-256color` y paso transparente de OSC/CSI.
- Hooks: el agente llama `warpy notify` (sin red, socket local) o emite OSC 9/777.
- No se requiere plugin propietario ni alterar el binario del agente.

## Presupuesto

| Métrica | Objetivo |
| --- | --- |
| idle, 1 terminal | ≤ 180 MB PSS |
| 6 terminales | ≤ 400 MB PSS |
| marginal por terminal | ≤ 30 MB |
| arranque en frío | ≤ 1.5 s hasta prompt usable |
| latencia de aviso | ≤ 1 s desde la señal |

## No objetivos (v1)

- Asistente AI propio, agentes cloud, colaboración, cuentas.
- Paridad completa con Warp (MCP, Warp Drive, workflows compartidos).
- Windows/macOS antes de estabilizar Linux.
- Render GPU propio; xterm.js es suficiente para el MVP.

## Métricas de éxito

- Podés correr 6 agentes y saber cuál necesita atención sin mirar cada pestaña.
- La RAM se mantiene dentro del presupuesto con scrollback lleno.
- Un comando que funciona en otra terminal funciona acá, sin ajustes.
- Instalar y empezar a usarlo no requiere cuenta ni configuración.
