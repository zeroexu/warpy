# CARD-0002: Pestañas y splits

> **Slice:** todo · **Aprobada:** sí · **Rama:** —

## Hipótesis

Si varias sesiones conviven en la misma ventana con foco y tamaño independientes, el usuario
puede correr 4–10 agentes sin alt-tab y sin pagar RAM por cada uno. Aprendemos si el costo
marginal por terminal de `ADR/0002` se sostiene en la práctica, antes de construir la capa de
atención (CARD-0004) encima de las pestañas.

## Alcance

- Modelo de **pane** en la UI: cada pane es una instancia de terminal con su propia sesión PTY,
  su `fit`, su foco y su tamaño (rem).
- **Pestañas** dentro de la única ventana/webview: crear, cerrar, cambiar y reordenar.
- **Splits** del área de terminal: dividir horizontal y verticalmente, con separadores
  redimensionables.
- Cerrar una pestaña o pane cierra **su** sesión (`terminal_close`) y no toca las demás.
- Nunca más de `MAX_SESSIONS` (12) sesiones: al intentar la 13.ª, la UI muestra el error del
  núcleo (`TooManySessions`) sin abrir un pane fantasma.
- Títulos de pestaña por clave i18n (`Terminal 1`, `Terminal 2`, …), sin texto hardcodeado.
- Layout persistido no requerido (ver Fuera de alcance), pero el estado de pestañas vive en un
  solo lugar, no duplicado en cada componente.

## Fuera de alcance

- Estado de atención por pestaña (badges `running`/`waiting_input`/`done`/`error`) — es
  CARD-0004. Esta slice deja el estado visible básico que ya existe por sesión.
- Bloques de comando y OSC 133 — CARD-0003.
- Persistencia de layout entre reinicios.
- Drag-and-drop para reordenar arrastrando: si el reordenar es con teclado/atajo, alcanza;
  el arrastre queda como deuda si aparece.
- Editor y árbol de archivos — CARD-0006/0007.
- Temas configurables.

## Criterios de aceptación

Cada criterio declara nivel y oráculo (`SLICING.md` §3, `JOURNEYS.md` §1–§2).

- [ ] AC-1 (nivel: unit · oráculo: invariante) El modelo de panes/pestañas rechaza cerrar la
      última pestaña (la app siempre tiene al menos una), y asignar foco mantiene exactamente
      un pane activo.
- [ ] AC-2 (nivel: journey · oráculo: estado) En la UI, con una terminal abierta, «nueva
      pestaña» abre una segunda sesión: escribir `echo dos` en la nueva muestra `dos` en la
      nueva y **no** en la primera.
- [ ] AC-3 (nivel: journey · oráculo: estado) Cambiar de pestaña conserva la salida de cada
      sesión: `hola` sigue en la pestaña 1 y `dos` en la pestaña 2 tras alternar.
- [ ] AC-4 (nivel: journey · oráculo: estado) Dividir el pane muestra dos terminales
      independientes lado a lado; escribir en una no aparece en la otra.
- [ ] AC-5 (nivel: journey · oráculo: estado) Cerrar una pestaña cierra **solo** su sesión: la
      otra sigue escribiendo y leyendo después del cierre.
- [ ] AC-6 (nivel: contract · oráculo: invariante) Con 12 sesiones abiertas, la UI no permite
      la 13.ª y muestra el error del núcleo; al cerrar una, la 13.ª vuelve a ser posible.
- [ ] AC-7 (nivel: manual · oráculo: métrica) Con 6 terminales y scrollback lleno (2.000
      líneas cada una), el PSS del árbol es ≤ 400 MB y el costo marginal por terminal es
      ≤ 30 MB (escenarios de `docs/memory.md`), medido en release con compositing off
      (`ADR-0003`).
- [ ] AC-8 (nivel: journey · oráculo: estado) El resize de la ventana y el de cada separador
      reacomodan solo el pane afectado; los demás conservan su tamaño relativo.

## Journeys

- AC-2 → `tests/journeys/tabs.spec.ts` — crear pestaña, escribir en cada una, afirmar salida
  independiente.
- AC-3 → `tests/journeys/tabs.spec.ts` — alternar pestañas y afirmar que cada salida persiste.
- AC-4 → `tests/journeys/splits.spec.ts` — dividir y afirmar dos terminales independientes.
- AC-5 → `tests/journeys/tabs.spec.ts` — cerrar una y afirmar que la otra sigue operativa.
- AC-8 → `tests/journeys/splits.spec.ts` — resize de ventana y de separador; el pane afectado
  cambia, el resto mantiene proporción.
- AC-1 y AC-6 viven en unit/contract; AC-7 es manual con `docs/memory.md`.

> Los journeys siguen usando el adaptador IPC falso (`VITE_IPC=fake`), como CARD-0001. El PTY
> real se cubre con el contract test de spawn. La deuda del journey del binario nativo
> (Tauri WebDriver) sigue abierta y aplica igual a esta slice.

## Incógnitas

- **Costo de 6 xterm.js en una webview**: ¿el scrollback lleno de 6 instancias entra en ≤ 400 MB
  y ≤ 30 MB marginal? Se resuelve midiendo en esta slice (AC-7); si no entra, se parte la slice
  o se ajusta el scrollback con ADR.
- **Render del webview con muchos panes**: el compositing off (`ADR-0003`) puede mostrar
  repintados más lentos con varios xterm. Se mide a mano; si degrada, se registra como deuda.
- **Reordenar pestañas**: ¿teclado/atajo alcanza para la v1 o hace falta arrastre? Se decide en
  `wip`; el arrastre no es criterio de aceptación.

## Riesgo

- **Medio.** No hay decisión estructural nueva (la invariante de «una sola webview» y el límite
  de 12 sesiones se mantienen). El riesgo real es de **memoria**: es la primera slice que puede
  romper el presupuesto de 6 pestañas de `ADR/0002`. Mitigación: AC-7 se mide antes de cerrar y
  el costo marginal es un gate explícito.

## Evidencia

<Se completa en la verificación: comando, resultado, sha, logs, bundles.>

## Estado

- **Hecho:** — (intake aprobado el 2026-11-29; no se implementó ni se creó rama)
- **Falta:** implementación. La rama `slice/CARD-0002-<slug>` se crea desde `develop` con
  `develop` ya actualizado con este intake.
- **Próximo paso:** abrir `slice/CARD-0002-panes-tabs` desde `develop` e implementar contra
  estos criterios.
- **Archivos tocados:** ninguno.
- **Preguntas abiertas:** el arrastre para reordenar es deuda o criterio; hoy queda fuera de
  alcance y se decide en `wip`.

## Estimación

L
