# CARD-0001: Panel de terminal con PTY real

> **Slice:** propuesta · **Aprobada:** no · **Rama:** —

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

- [ ] AC-1 (nivel: contract · oráculo: estado) Al spawnear `$SHELL`, escribir `echo hola`,
      la salida contiene `hola` y el proceso reporta exit code 0.
- [ ] AC-2 (nivel: unit · oráculo: invariante) El ring buffer nunca supera 2 MiB: al recibir
      más datos, descarta lo más viejo y conserva el orden del resto.
- [ ] AC-3 (nivel: unit · oráculo: invariante) El session manager rechaza la sesión 13 con
      `CommandError::TooManySessions`.
- [ ] AC-4 (nivel: journey · oráculo: estado) En la UI, escribir `echo hola` en el panel
      muestra `hola` en el terminal y el panel queda enfocable y redimensionable.
- [ ] AC-5 (nivel: manual · oráculo: métrica) Con la app idle y una terminal, el **PSS** del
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

Pendiente de implementación: comando de check, salida, sha, medición de PSS y capturas del
journey.

## Estado

- **Hecho:** nada.
- **Falta:** implementar el núcleo Rust, la UI del panel y los tests.
- **Próximo paso:** aprobar la tarjeta y crear `slice/CARD-0001-pty-pane` desde `develop`.
- **Archivos tocados:** —
- **Preguntas abiertas:** ninguna bloqueante.

## Estimación

M
