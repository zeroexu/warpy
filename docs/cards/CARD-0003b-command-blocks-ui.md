# CARD-0003b: Bloques de comando en la UI

> **Slice:** propuesta · **Aprobada:** no · **Rama:** —

## Hipótesis

Si cada comando se muestra como un bloque con su salida, duración y exit code, el usuario
deja de hojear una pared de texto para reconstruir qué pasó. Es la primera capa del producto
que **estructura** la salida en vez de solo mostrarla.

## Alcance

- La UI consume `terminal://block/<id>` (producido por CARD-0003a) y agrupa la salida del
  terminal en bloques.
- Cada bloque muestra: comando, salida colapsable, duración y exit code (fallido si ≠ 0).
- Un bloque se puede copiar **solo su salida**, sin el prompt ni el comando.
- Si no hay eventos de bloque (shell sin OSC 133), la UI cae al render de texto actual: un
  solo bloque implícito, sin romper nada.

## Fuera de alcance

- El parser OSC 133: CARD-0003a (prerrequisito).
- Instalar la integración de shell en el rc del usuario.
- Buscar dentro de los bloques, exportarlos o enlazarlos: deuda posterior.
- Reescribir el scrollback: los bloques son una vista sobre la salida, no un reemplazo del
  buffer de xterm.

## Criterios de aceptación

- [ ] AC-1 (nivel: journey · oráculo: estado) Correr `echo hola` muestra un bloque con el
      comando `echo hola` y, dentro, la salida `hola`.
- [ ] AC-2 (nivel: journey · oráculo: estado) Correr `false` muestra el bloque marcado como
      fallido (exit ≠ 0); un comando que sale bien no.
- [ ] AC-3 (nivel: journey · oráculo: estado) «Copiar salida» de un bloque copia `hola` y
      **no** el `echo hola` ni el prompt, verificable por el portapapeles del navegador de test.
- [ ] AC-4 (nivel: journey · oráculo: estado) Sin eventos de bloque (shell sin OSC 133), la
      terminal sigue mostrando la salida como hoy; el journey no depende de OSC.
- [ ] AC-5 (nivel: manual · oráculo: métrica) Con 6 terminales y 200 bloques cada una, el PSS
      del árbol sigue ≤ 400 MB con compositing off (`docs/memory.md`).

## Journeys

- AC-1/AC-2/AC-3 → `tests/journeys/blocks.spec.ts` — el adaptador IPC falso emite un evento
  de bloque; se afirma el bloque, el exit code y el contenido copiado.
- AC-4 → `tests/journeys/blocks.spec.ts` — mismo adaptador, sin emitir eventos de bloque;
  se afirma que la salida se ve igual que antes.
- AC-5 es manual; se registra en `docs/memory.md` al cerrar.

## Incógnitas

- Cómo convive el DOM de bloques con el renderer de xterm sin duplicar memoria: se mide con
  AC-5.
- Dónde vive el estado de «bloque colapsado»: por pane, no global. Se decide en `wip`.

## Riesgo

- **Medio.** Es la primera slice que puede duplicar el texto en memoria (buffer de xterm +
  DOM de bloques). Mitigación: el bloque es una vista sobre un rango, no una copia, y AC-5 es
  gate explícito.

## Evidencia

<poblada por la verificación.>

## Estado

- **Hecho:** —
- **Falta:** todo. Depende de CARD-0003a.
- **Próximo paso:** aprobar criterios después de que CARD-0003a esté en `qa`.
- **Archivos previstos:** `src/features/terminal/` (bloques), `src/shared/ipc/terminal.ts`
  (evento de bloque), `tests/journeys/blocks.spec.ts`, `src/i18n/locales/{en,es}.json`.
- **Preguntas abiertas:** colapso por defecto de bloques largos.

## Estimación

M
