# CARD-0005: `warpy notify` y hooks de agentes

> **Slice:** propuesta · **Aprobada:** no · **Rama:** —

## Hipótesis

Si un agente puede declarar «necesito input» o «terminé» sin OSC 133, el producto deja de
depender de que el shell tenga integración: cualquier CLI de agente puede señalizar por un
socket local, sin red. Es la señal de **alta confianza** que le falta a CARD-0004a.

## Alcance

- Subcomando `warpy notify --session <id> --kind request|done|error --title … --body …` que
  escribe en un socket Unix local (o named pipe) que escucha la app.
- El binario no abre red: escribe en un socket local y sale.
- La app traduce un mensaje del socket a una señal de atención (la misma que consume la
  política de CARD-0004a).
- Documentación de cómo engancharlo en los hooks de Claude Code (`Notification`, `Stop`) y de
  Command Code, como **ejemplo**, no como dependencia.
- `warpy notify` fuera de una app corriendo falla con un mensaje claro y código ≠ 0, sin
  colgarse.

## Fuera de alcance

- Que los hooks de un agente concreto funcionen en CI: no es determinista y no es criterio.
  Se documenta el procedimiento y se verifica a mano una vez.
- La UI de avisos: CARD-0004b.
- Autenticación del socket más allá de los permisos del sistema de archivos del usuario.

## Criterios de aceptación

- [ ] AC-1 (nivel: contract · oráculo: estado) Un `warpy notify --kind done` contra el socket
      de una app viva llega como señal de atención de esa sesión, con el `kind` correcto.
- [ ] AC-2 (nivel: contract · oráculo: estado) `warpy notify` sin app escuchando sale ≠ 0 con
      un mensaje accionable y no se cuelga.
- [ ] AC-3 (nivel: unit · oráculo: invariante) El parser del mensaje del socket rechaza un
      `kind` desconocido y un `session` inexistente sin afectar a otras sesiones.
- [ ] AC-4 (nivel: unit · oráculo: invariante) El binario no importa APIs de red: la regla de
      dependencia del árbol lo prohíbe (`tests/dependency_rules.rs`).
- [ ] AC-5 (nivel: manual · oráculo: estado) Un hook real de Claude Code o Command Code,
      documentado en el repo, dispara la señal una vez (procedimiento reproducible + salida).

## Journeys

- Ninguno propio: la superficie ya está cubierta por CARD-0004b (badge/aviso). Esta slice
  aporta el **productor** de la señal, verificado por contrato.
- AC-5 es manual con procedimiento escrito; no se automatiza porque depende de las versiones
  de los agentes externos.

## Incógnitas

- Ruta y nombre del socket por usuario y su limpieza al cerrar la app. Se decide en `wip`.
- Si `warpy notify` debe ser el mismo binario o un `warpy` con subcomando (hoy no hay CLI).
  Se resuelve con un ADR mínimo si crece.

## Riesgo

- **Bajo–medio.** Superficie local nueva (un socket). Mitigación: permisos del socket al
  usuario, sin red, y AC-2/AC-3 para fallos limpios.

## Evidencia

<poblada por la verificación.>

## Estado

- **Hecho:** —
- **Falta:** todo. Consume la política de CARD-0004a.
- **Próximo paso:** aprobar criterios.
- **Archivos previstos:** `src-tauri/src/bin/` o `apps/commands.rs` (subcomando),
  `src-tauri/src/modules/agents/`, `tests/dependency_rules.rs`,
  `docs/agents-hooks.md` (procedimiento de AC-5).
- **Preguntas abiertas:** formato del mensaje y versionado del protocolo del socket.

## Estimación

M
