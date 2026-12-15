# Arquitectura — warpy

> Terminal de escritorio local-first. El **núcleo** vive en Rust; la **presentación** es una
> webview React que solo consume DTOs por IPC. Este documento fija qué es el sistema, qué no
> se negocia y dónde vive cada cosa.

## 1. Principios no negociables

1. **PTY real, sin simulación.** La fidelidad del terminal es el producto. Todo lo demás
   (bloques, editor, avisos) es una capa que no puede alterar bytes, secuencias de escape ni
   el estado del proceso.
2. **Local-first y sin telemetría por defecto.** En v1 no hay cuenta, red en background ni
   analytics. Una telemetría futura, si aporta, tiene que ser propia, opt-in y con ADR
   (`ADR/0002`).
3. **Memoria acotada y medida.** Presupuesto en §8; ningún cambio lo rompe sin ADR.
4. **Una sola webview.** Pestañas y paneles viven en la misma ventana.
5. **Rust es dueño del sistema.** Procesos, PTYs, filesystem, notificaciones y persistencia
   viven en Rust. La UI no importa APIs del sistema fuera de `src/shared/ipc`.
6. **El hilo de UI nunca bloquea.** Lecturas de PTY, I/O de archivos y watchers van a workers;
   la UI recibe eventos.

## 2. Contextos

| Contexto | Responsabilidad | Puertos principales |
| --- | --- | --- |
| `terminal` | sesiones, PTY, ciclos de vida, buffers y flow control | `PtySpawner`, `SessionStore` |
| `notifications` | estado de atención, reglas y entrega de avisos | `Notifier`, `SignalSource` |
| `workspace` | cwd, árbol de archivos, lectura/escritura y cambios en disco | `WorkspaceFs`, `WorkspaceWatcher` |
| `documents` | buffers de edición, dirty state y guardado | `DocumentStore` |
| `agents` | ingesta de señales de CLIs de agentes (hooks, OSC, bell) | `AgentSignalBus` |
| `settings` | presupuestos, temas, scrollback y preferencias | `SettingsStore` |

Regla de dependencia: `domain` no conoce `infrastructure` ni la plataforma; los adaptadores
conocen al dominio, nunca al revés (`CONVENTIONS/tauri.md` §4).

## 3. Layout

```text
src-tauri/src/
  shared/                         # value objects y funciones puras
  config/                         # AppConfig validada
  modules/
    terminal/
      domain/{entities,ports,errors}/ + flow_control.rs
      application/use_cases/{spawn,write,resize,close}_session.rs
      infrastructure/pty/portable_pty.rs
    notifications/
      domain/{entities,ports,policy.rs}
      application/use_cases/raise_attention.rs
      infrastructure/os/desktop_notifier.rs
    workspace/
      domain/{entities,ports}/
      application/use_cases/{list_tree,read_file,write_file}.rs
      infrastructure/fs/{local_fs,watcher}.rs
    documents/…
    agents/…                      # socket local de `warpy notify`, parser OSC
    settings/…
  apps/
    commands.rs                   # #[tauri::command] finos
    events.rs                     # nombres y payloads de eventos
    bootstrap.rs                  # composition root único
  main.rs
src/
  shared/ipc/                     # único lugar que toca @tauri-apps/api
  shared/memory.ts                # presupuesto y límites compartidos
  features/terminal/              # xterm.js, panes, tabs
  features/notifications/         # badges, toasts, mailbox
  features/workspace/             # file tree
  features/editor/                # CodeMirror 6
  features/settings/
  app/
```

## 4. Borde IPC

Cada `#[tauri::command]` valida el DTO, llama a un caso de uso y traduce el error a
`CommandError`. Solo cruzan DTOs; nunca entidades ni rutas internas.

| Comando | Entrada | Salida |
| --- | --- | --- |
| `terminal_spawn` | `{ cwd, cols, rows, shell? }` | `{ sessionId }` |
| `terminal_write` | `{ sessionId, data }` | `()` |
| `terminal_resize` | `{ sessionId, cols, rows }` | `()` |
| `terminal_close` | `{ sessionId }` | `()` |
| `workspace_tree` | `{ path, depth }` | `TreeNode[]` |
| `file_read` / `file_write` | `{ path, content? }` | `{ content }` / `()` |
| `settings_get` / `settings_set` | `{ key, value? }` | valor |
| `notifications_test` | `{}` | `()` |

Eventos (Rust → UI):

- `terminal://output/<id>` — bytes decodificados en lotes (≤ 16 ms), no por byte.
- `terminal://block/<id>` — bloque de comando OSC 133: `command`, `output`, `exitCode`,
  `status` (`succeeded` · `failed` · `unknown`) y `truncated`.
- `terminal://state/<id>` — `running` · `waiting_input` · `done` · `error`.
- `attention://raised` — aviso con `sessionId`, `kind`, `title`, `body`, `unread`.
- `workspace://changed` — rutas invalidadas.

## 5. Flujo de una tecla

```text
xterm onData
  → adapter IPC (src/shared/ipc/terminal.ts)
    → terminal_write (valida DTO)
      → WriteSession (caso de uso)
        → PtySession::write
          → shell
```

La UI **no** hace eco local: el PTY es la fuente de verdad del eco, del cursor y del estado.

## 6. Flujo de salida y flow control

1. Un lector dedicado lee chunks del PTY.
2. Cada chunk se copia al **ring buffer** acotado de la sesión (≤ 2 MiB) y se encola para la UI.
3. La UI confirma consumo. Si el backlog supera el umbral, se pausa la lectura del PTY; al
   bajar, se reanuda.
4. Si la ventana se oculta, el renderer se pausa; el buffer sigue acotado.

Nunca se acumula salida sin límite. Una salida de 10 GB no puede convertirse en 10 GB de RAM.

## 7. Detección de atención

Un terminal no sabe si un proceso "espera respuesta" en general; se combinan señales con
confianza distinta:

| Señal | Confianza | Estado |
| --- | --- | --- |
| OSC 133 (shell integration): prompt listo / comando terminado | alta | `done` |
| Código de salida distinto de 0 (OSC 133 D) | alta | `error` |
| OSC 9 / OSC 777 (notificación explícita) | alta | `waiting_input` o `done` según payload |
| Bell (`\a`) | alta | `waiting_input` |
| Hook de agente (`warpy notify`, socket local) | alta | el que declare el hook |
| Prompt de contraseña en la cola de salida (`Password:`) | media | `waiting_input` |
| Salida inactiva ≥ T y proceso vivo | baja | `waiting_input` **solo si** el usuario lo habilita |

Reglas:

- Las señales de alta confianza disparan aviso del sistema si la app no está enfocada.
- La heurística de baja confianza está apagada por defecto; cuando se habilita, se marca como
  "posible" para no mentir.
- El estado de pestaña se limpia al enfocar la sesión; el aviso no.

Integración con agentes:

- `warpy notify --session <id> --kind request|done|error --title … --body …` escribe en un
  socket Unix local (o named pipe) que la app escucha. No requiere red.
- Hooks de Claude Code (`Notification`, `Stop`) y de Command Code invocan ese binario.
- Además se soportan OSC 9/777 para scripts y herramientas que ya los emiten.

## 8. Memoria

Presupuesto (detalle y arnés en `docs/memory.md`):

| Escenario | Límite |
| --- | --- |
| idle, 1 terminal | ≤ 180 MB PSS |
| 6 terminales con scrollback lleno | ≤ 400 MB PSS |
| marginal por terminal | ≤ 30 MB |
| buffer en vuelo por sesión | ≤ 2 MiB |
| scrollback por terminal | 2.000 líneas |

Palancas: una webview, xterm con scrollback acotado, flow control, ring buffer, render solo de
lo visible, CodeMirror en vez de Monaco, sin indexador ni telemetría.

## 9. Reglas de dependencia

- `domain/` no importa `infrastructure/`, `apps/`, crates de plataforma ni SDKs externos.
- `src/features/**` no importa `@tauri-apps/api`; solo `src/shared/ipc/**`.
- `std::process`, `portable_pty` y `notify` viven en `infrastructure/`.
- Un `#[tauri::command]` que crece deja de ser wiring y se mueve a un caso de uso.
- Verificado con `tests/dependency_rules.rs` y `dependency-cruiser` (cuando exista el segundo
  módulo).

## 10. Pruebas

| Nivel | Qué cubre |
| --- | --- |
| unit (Rust) | dominio, política de atención, flow control, límites |
| contract (Rust) | PTY real: spawn, echo, resize, cierre y código de salida |
| unit/render (TS) | componentes de UI y buffers |
| journey | interacción real de la webview contra Vite con adaptador IPC falso |
| memory | arnés de PSS con escenarios fijos |

Un test de render no satisface un criterio de interacción (`JOURNEYS.md`).

## 11. Riesgos abiertos

- **Piso de RAM del webview** en distintas distros. Mitigación: medir; si no alcanza, modo bajo
  consumo o UI nativa (ADR nuevo).
- **Falsos positivos de "esperando input".** Mitigación: confianza por señal y heurística
  opt-in.
- **Throughput de xterm.js** con builds ruidosos. Mitigación: batching + flow control + medir.
- **Notificaciones del sistema** dependen de D-Bus y del daemon del escritorio. Mitigación:
  fallback a badge/toast interno y test explícito.
- **Seguridad de la webview**: CSP estricta y capabilities mínimas en Tauri.
