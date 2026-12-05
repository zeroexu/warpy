# CARD-0002: Pestañas y splits

> **Slice:** qa · **Aprobada:** sí · **Rama:** `slice/CARD-0002-panes-tabs`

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

- [x] AC-1 (nivel: unit · oráculo: invariante) El modelo de panes/pestañas rechaza cerrar la
      última pestaña (la app siempre tiene al menos una), y asignar foco mantiene exactamente
      un pane activo.
- [x] AC-2 (nivel: journey · oráculo: estado) En la UI, con una terminal abierta, «nueva
      pestaña» abre una segunda sesión: escribir `echo dos` en la nueva muestra `dos` en la
      nueva y **no** en la primera.
- [x] AC-3 (nivel: journey · oráculo: estado) Cambiar de pestaña conserva la salida de cada
      sesión: `hola` sigue en la pestaña 1 y `dos` en la pestaña 2 tras alternar.
- [x] AC-4 (nivel: journey · oráculo: estado) Dividir el pane muestra dos terminales
      independientes lado a lado; escribir en una no aparece en la otra.
- [x] AC-5 (nivel: journey · oráculo: estado) Cerrar una pestaña cierra **solo** su sesión: la
      otra sigue escribiendo y leyendo después del cierre.
- [x] AC-6 (nivel: contract · oráculo: invariante) Con 12 sesiones abiertas, la UI no permite
      la 13.ª y muestra el error del núcleo; al cerrar una, la 13.ª vuelve a ser posible.
- [x] AC-7 (nivel: manual · oráculo: métrica) Con 6 terminales y scrollback lleno (2.000
      líneas cada una), el PSS del árbol es ≤ 400 MB y el costo marginal por terminal es
      ≤ 30 MB (escenarios de `docs/memory.md`), medido en release con compositing off
      (`ADR-0003`).
- [x] AC-8 (nivel: journey · oráculo: estado) El resize de la ventana y el de cada separador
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

- `./scripts/check --full` → **verde** (exit 0): tests, typecheck, lint, build, arquitectura,
  cobertura y **7 journeys** (AC-2/3, AC-5, AC-6, AC-4, AC-8 x2 y el AC-4 de CARD-0001).
- **AC-1 (unit):** `src/features/workspace/model.test.ts` → 22 tests. Cubre: siempre ≥1
  pestaña, rechazo de la última, exactamente un pane enfocado, split anidado, cierre de pane
  en rama profunda, colapso del split, resize acotado (mín/máx) y por ruta, y errores de id
  desconocido. Cobertura del modelo: **100 % líneas / 91.07 % ramas**.
- **AC-2/AC-3 (journey):** `tests/journeys/tabs.spec.ts` → nueva pestaña abre su propia sesión;
  `echo dos` no aparece en la primera; alternar conserva `hola` y `dos`.
- **AC-4 (journey):** `tests/journeys/splits.spec.ts` → split derecho da 2 panes; el nuevo no
  hereda la salida del primero; escribir en uno no aparece en el otro.
- **AC-5 (journey):** `tests/journeys/tabs.spec.ts` → cerrar una pestaña deja 1 pane y el otro
  sigue operativo (`echo sigue`).
- **AC-6 (journey sobre el límite del núcleo):** con 12 pestañas visibles, la 13.ª se rechaza
  con `terminal.errors.tooManySessions`; al cerrar una, vuelve a ser posible.
- **AC-8 (journey):** resize de ventana reacomoda ambos panes y resize por separador
  (`ArrowRight`) cambia la proporción y actualiza `aria-valuenow`.
- **AC-7 (manual, `docs/memory.md`, release, compositing off de `ADR-0003`)**, 3 corridas:
  1 terminal idle **161.9 / 161.8 / 161.8 MB**; 6 terminales con scrollback lleno (2.100
  líneas c/u) **188.1 / 187.8 / 187.2 MB**; **costo marginal 5.2 / 5.2 / 5.1 MB**.
  Presupuesto: ≤ 400 MB y ≤ 30 MB marginal → **cumple con margen**.
- **Defectos corregidos durante la implementación (no escaparon a `qa`):**
  - `splitPane` con un pane desconocido devolvía el workspace sin cambios (no fallaba); ahora
    lanza `pane desconocido`. Cubierto por test.
  - `closePane` validaba el conteo antes que la existencia: un id inválido daba el error
    equivocado. Ahora valida existencia primero. Cubierto por test.
  - `resizeSplit` movía "el primer split de esa orientación", no el handle arrastrado; con
    splits anidados movía el equivocado. Ahora recibe una **ruta** (`SplitPath`). Cubierto por
    test y por el journey de separador.

## Verificación independiente (ronda 1, 2026-11-29)

El verificador (contexto independiente, checkout limpio de la rama) encontró un defecto real
en la superficie de AC-8:

- **D1 — el `aria-valuenow` del separador no reflejaba el producto.** `SplitHandle` llevaba
  un contador local (`useState(50)`, acotado 0–100) desacoplado de la proporción real del
  modelo (acotada 0.2–0.8): tras arrastrar nunca se actualizaba, al bajar con teclado seguía
  hacia 0 aunque el split se detenía en 0.2, y un split con ratio ≠ 0.5 reportaba 50. El
  journey original solo exigía `aria-valuenow != "50"`, que validaba el contador local en vez
  del producto.
- **Fix:** el handle toma `ratio` del modelo como única fuente; `aria-valuemin/max/now` se
  derivan de `MIN_SPLIT_RATIO` y de la proporción real. **Journey endurecido** a valores
  exactos (50 → 60 tras dos pasos, tope 80 tras ocho) y **mutación confirmada**: con el
  contador local el journey muere (`Expected "20", Received "0"`).

## Hallazgo de proceso (CI)

En el PR #3, el job `journeys` sale **skipping** salvo que el PR tenga la etiqueta `journeys`
o se lance por `workflow_dispatch`/push. Yo forcé una corrida por `workflow_dispatch` y
`check` + `journeys` pasaron. Es una debilidad del gate, no de la slice: un PR puede mergearse
con `check` verde y journeys sin correr. Recomendación (fuera de esta slice): que `journeys`
corra por defecto en todo PR, o que la protección de rama exija ese check.

## Cobertura

- Modelo (`model.ts`), donde vive la lógica de AC-1/AC-6: **100 % líneas / 91 % ramas**.
- Cobertura del diff medida con V8 (`--coverage.include='src/**'`): **~9 %**, porque
  `TerminalView`/`PaneTree`/`WorkspaceView` (React) no se instrumentan en Vitest y solo los
  ejercitan los journeys. Es la misma **deuda estructural** declarada en CARD-0001: V8 no
  instrumenta Playwright. Se acepta como deuda (ver `docs/estado.md`); el oráculo de los
  componentes es el journey, no la línea cubierta.

## Estado

- **Hecho:** modelo puro de pestañas/panes/splits (`features/workspace/model.ts`) con
  validación de invariantes; `WorkspaceView` (barra de pestañas, crear/cerrar/cambiar, split
  horizontal/vertical, error de límite de sesiones); `PaneTree` con separadores arrastrables y
  por teclado, con ruta por split; `TerminalView` reutilizable por pane (una sesión por pane,
  conserva el separador de altura por pane de CARD-0001); i18n en ambas locales; journeys de
  pestañas y splits.
- **Falta:** verificación independiente (ronda 1 de esta slice) antes de mergear. Deuda
  declarada: cobertura del diff estructural (React no instrumentado por V8).
- **Próximo paso:** entregar a verificación; no cerrar desde el worker.
- **Archivos tocados:** `src/features/workspace/{model.ts,model.test.ts,PaneTree.tsx,WorkspaceView.tsx,workspace.css}`,
  `src/features/terminal/{TerminalView.tsx,-TerminalPane.tsx}`, `src/app/App.tsx`,
  `src/main.tsx`, `src/i18n/locales/{en,es}.json`, `tests/journeys/{tabs,splits}.spec.ts`,
  `tests/selectors/workspace.ts`.
- **Preguntas abiertas:** ninguna bloqueante.
- **Archivos tocados:** ninguno.
- **Preguntas abiertas:** el arrastre para reordenar es deuda o criterio; hoy queda fuera de
  alcance y se decide en `wip`.

## Estimación

L
