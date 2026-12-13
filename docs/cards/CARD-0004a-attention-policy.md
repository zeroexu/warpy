# CARD-0004a: Política de estados de atención

> **Slice:** propuesta · **Aprobada:** no · **Rama:** —

## Hipótesis

Si el núcleo traduce señales (OSC 133 D, bell, exit code) a un estado de atención por sesión,
la UI puede mostrar «corriendo / espera input / terminó / error» sin heurísticas propias. Es
la mitad determinista de la atención: la que se puede testear sin pantalla.

## Alcance

- Estado de atención por sesión: `running` · `waiting_input` · `done` · `error`, derivado de
  señales de **alta confianza** (OSC 133 D, bell, exit code).
- La política vive en el dominio (`modules/notifications/domain/policy.rs`): recibe una señal
  con su confianza y devuelve el estado y si merece aviso.
- El estado se emite por `terminal://state/<id>` (el evento ya existe); la política no cambia
  el contrato, lo llena con más información.
- La heurística de baja confianza («salida inactiva ≥ T») queda **apagada por defecto** y
  fuera de esta slice.

## Fuera de alcance

- Badges, toasts y aviso del sistema: CARD-0004b.
- La heurística de inactividad y su opt-in: deuda posterior.
- Hooks de agentes (`warpy notify`): CARD-0005.
- El parser OSC 133: CARD-0003a (prerrequisito para leer D).

## Criterios de aceptación

- [ ] AC-1 (nivel: unit · oráculo: invariante) Un exit code 0 deriva `done`; uno ≠ 0 deriva
      `error`; un bell deriva `waiting_input`; ninguno inventa estado sin señal.
- [ ] AC-2 (nivel: unit · oráculo: invariante) La política marca «merece aviso» solo cuando la
      sesión **no** está enfocada y el estado es `waiting_input` o `done`, nunca en `running`.
- [ ] AC-3 (nivel: contract · oráculo: estado) Una sesión real que corre `false` emite
      `terminal://state` con `error`; una que corre `echo` y `exit` emite `done`.
- [ ] AC-4 (nivel: unit · oráculo: invariante) La latencia de la política es síncrona: el
      estado se calcula en el mismo evento que la señal, sin timers que lo difieran.

## Journeys

- Ninguno: sin superficie operable. La UI llega en CARD-0004b.
- Deuda declarada: la latencia ≤ 1 s de `ADR/0002` se mide end-to-end en CARD-0004b, no acá.

## Incógnitas

- Cómo representar la confianza media (prompt de contraseña) sin mezclarla con la alta. Se
  resuelve dejándola fuera de esta slice y documentándola como deuda.

## Riesgo

- **Bajo.** Dominio puro. El riesgo es de **falsos positivos** de atención; mitigación: solo
  señales de alta confianza y AC-2 sobre cuándo avisar.

## Evidencia

<poblada por la verificación.>

## Estado

- **Hecho:** —
- **Falta:** todo. Depende de CARD-0003a para leer OSC 133 D.
- **Próximo paso:** aprobar criterios.
- **Archivos previstos:** `src-tauri/src/modules/notifications/domain/{policy.rs,entities.rs}`,
  `src-tauri/src/modules/terminal/application/session_manager.rs`,
  `src-tauri/src/apps/events.rs`.
- **Preguntas abiertas:** qué estados limpia el foco y cuáles persisten (ADR de atención).

## Estimación

S
