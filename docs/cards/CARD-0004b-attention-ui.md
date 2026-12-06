# CARD-0004b: Badges de pestaña y aviso del sistema

> **Slice:** propuesta · **Aprobada:** no · **Rama:** —

## Hipótesis

Si el estado de atención del núcleo se ve en la pestaña y despierta al usuario cuando la app
está en segundo plano, se puede correr un agente en otra pestaña y volver solo cuando hace
falta. Es la capa que hace usable el multitasking de CARD-0002.

## Alcance

- Cada pestaña muestra un badge de su estado: `running` · `waiting_input` · `done` · `error`.
- «No leído»: un cambio a `waiting_input`/`done`/`error` marca la pestaña; enfocarla lo limpia.
- Aviso del sistema (notificación del escritorio) cuando la política dice «merece aviso»
  (CARD-0004a) y la ventana no está enfocada.
- Fallback a badge interno cuando el sistema no tiene demonio de notificaciones.
- Todo el texto por i18n (`CONVENTIONS/i18n-web.md`).

## Fuera de alcance

- La política y los estados: CARD-0004a (prerrequisito).
- `warpy notify` y hooks de agentes: CARD-0005.
- Configurar sonido, cadencia o agrupado de avisos.
- Aviso en macOS/Windows específico: se documenta, se valida en Linux en esta slice.

## Criterios de aceptación

- [ ] AC-1 (nivel: journey · oráculo: estado) Un comando que termina con exit ≠ 0 pone la
      pestaña en `error`; uno que termina en 0 la pone en `done`.
- [ ] AC-2 (nivel: journey · oráculo: estado) Con una pestaña en segundo plano que pasa a
      `waiting_input`, la pestaña muestra «no leído»; al enfocarla, el indicador desaparece.
- [ ] AC-3 (nivel: journey · oráculo: estado) Con la ventana sin foco, un cambio que merece
      aviso dispara una notificación; enfocada, no.
- [ ] AC-4 (nivel: journey · oráculo: estado) Sin demonio de notificaciones, el cambio se ve
      igual como badge interno y no hay error de consola.
- [ ] AC-5 (nivel: manual · oráculo: métrica) La latencia señal → badge visible es ≤ 1 s
      (`ADR/0002`), medida sobre el binario release.

## Journeys

- AC-1/AC-2 → `tests/journeys/attention.spec.ts` — el adaptador IPC falso emite estados; se
  afirma el badge y el no leído al enfocar.
- AC-3/AC-4 → `tests/journeys/attention.spec.ts` — se simula la falta de foco y la ausencia
  de notificador; se afirma aviso vs. fallback, con las excepciones de consola declaradas.
- AC-5 es manual, sobre release.

## Incógnitas

- Cómo detectar «ventana enfocada» de forma fiable en Tauri 2 (evento de foco de ventana). Se
  resuelve en `wip`; si no es fiable, se declara deuda y se cae al badge.
- Si el aviso del sistema se puede testear sin daemon en CI: probablemente no; se declara.

## Riesgo

- **Medio.** Depende de D-Bus y del demonio de notificaciones del escritorio; varía por
  distro. Mitigación: fallback a badge y AC-4 explícito.

## Evidencia

<poblada por la verificación.>

## Estado

- **Hecho:** —
- **Falta:** todo. Depende de CARD-0004a.
- **Próximo paso:** aprobar criterios después de CARD-0004a en `qa`.
- **Archivos previstos:** `src/features/notifications/`, `src/features/workspace/WorkspaceView.tsx`,
  `src-tauri/src/modules/notifications/infrastructure/os/desktop_notifier.rs`,
  `tests/journeys/attention.spec.ts`, `src/i18n/locales/{en,es}.json`.
- **Preguntas abiertas:** comportamiento multi-monitor y agrupado de avisos.

## Estimación

M
