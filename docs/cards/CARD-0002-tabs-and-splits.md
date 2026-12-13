# CARD-0002: Pestañas y splits

> **Slice:** done · **Aprobada:** sí · **Rama:** `slice/CARD-0002-panes-tabs` (mergeada a
> `develop` el 2026-12-13)

> **Reabierta el 2026-12-05.** La verificación ronda 2 (con `scripts/verify`) **rechazó**:
> las pestañas no crean sesión propia. Los criterios AC-2, AC-3 y AC-5 **no** estaban
> cumplidos; el journey los daba por buenos porque estaba derivado de la implementación.
> Ver § «Verificación independiente (ronda 2)». Los checkboxes de esos AC se desmarcaron.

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
- [x] AC-9 (nivel: journey · oráculo: estado) Reordenar una pestaña con el teclado
      (`Alt+←`/`Alt+→`) cambia su posición sin remontar su sesión ni cambiar la activa.
- [x] AC-10 (nivel: journey · oráculo: estado) Cerrar un pane individual cierra **solo** su
      sesión y deja el resto de la pestaña operativo, con su salida intacta.
- [x] AC-11 (nivel: journey · oráculo: estado) Dividir o colapsar un split **no remonta** la
      vista de los panes que ya existían: su scrollback visible se conserva.
- [x] AC-12 (nivel: journey · oráculo: invariante) A 320 px de ancho, con muchas pestañas y
      un split, no hay overflow horizontal y los controles de crear/cerrar/dividir están
      dentro del viewport.

## Journeys

- AC-2 → `tests/journeys/tabs.spec.ts` — crear pestaña: dos panes montados, escribir en la
  nueva, afirmar que `dos` no aparece en la primera.
- AC-3 → `tests/journeys/tabs.spec.ts` — alternar pestañas y afirmar que cada salida persiste
  y no se contamina la otra.
- AC-4 → `tests/journeys/splits.spec.ts` — dividir y afirmar dos terminales independientes.
- AC-5 → `tests/journeys/tabs.spec.ts` — cerrar una y afirmar que la otra **sigue respondiendo**
  (no solo que el panel se ve) y no heredó su salida.
- AC-6 → `tests/journeys/tabs.spec.ts` (contract sobre el límite del núcleo): 12 panes, el 13.º
  se rechaza con `terminal.errors.tooManySessions` y no queda un panel fantasma.
- AC-8 → `tests/journeys/splits.spec.ts` — resize de ventana y de separador; el pane afectado
  cambia, el resto mantiene proporción.
- AC-9 → `tests/journeys/tabs.spec.ts` — reordenar con `Alt+←` y afirmar la nueva posición y
  que la salida de la sesión se conserva.
- AC-10 → `tests/journeys/tabs.spec.ts` — dos panes con salida distinta, cerrar el enfocado y
  afirmar que el otro sigue respondiendo sin heredar la salida.
- AC-11 → `tests/journeys/splits.spec.ts` — escribir antes de dividir y afirmar que la salida
  del pane original sigue visible **después** del split.
- AC-12 → `tests/journeys/splits.spec.ts` — viewport 320 px, 10 pestañas y un split, en
  inglés **y en español** (`test.use({ locale: "es-ES" })`): sin overflow horizontal y
  controles alcanzables.
- AC-1 y AC-6 (unit/contract del límite) viven además en Vitest; AC-7 es manual con
  `docs/memory.md`.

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

## Verificación independiente (ronda 2, 2026-12-05)

Corrida con `./scripts/verify CARD-0002-tabs-and-splits --model deepseek/deepseek-v4.1-flash`
sobre `38753aa`. Veredicto: **rechazar**. Evidencia en
`artifacts/verify/CARD-0002-tabs-and-splits-38753aa*.json`.

**El gate determinista estaba verde y no vio nada de esto**: `check --full` pasó con 28 tests,
7 journeys, cobertura parseable y `operated=100.0`. El defecto lo encontró el verificador
**operando la app**.

### D2 — Las pestañas no crean sesión propia (AC-2, AC-3, AC-5)

**Síntoma operado:** abrir la app con `VITE_IPC=fake`, escribir `echo hola`, pulsar «New tab».
Con dos pestañas visibles hay **un solo** `textbox` y **un solo** `.terminal-pane` montado, y
la pestaña 2 arranca mostrando la salida de la 1. Escribir `echo dos` en la «nueva» hace que
`dos` aparezca también al volver a la pestaña 1: `hola` y `dos` conviven en ambas.

**Causa:** `src/features/workspace/WorkspaceView.tsx:170` renderiza `tab.tree` (solo la
pestaña activa) en la misma posición del árbol React. Al cambiar de pestaña, el
`<TerminalView>` se **reutiliza** (mismo tipo, misma posición) y `sessionKey` es `0` para todo
pane (`WorkspaceView.tsx:92`; el mapa `sessionKeys` de `:29` solo hace `set(pane, 0)` en `:78`
y nunca incrementa). El efecto `[ipc, sessionKey]` de `TerminalView.tsx:135` no vuelve a hacer
`spawn`, así que la sesión PTY es una sola y compartida. No hay `key` por pestaña/pane.
Al cerrar una pestaña tampoco se llama `terminal_close`, porque la sesión compartida sigue
montada.

**Efecto colateral:** abrir una pestaña después de tener splits **colapsa** el pane a uno
solo (el estado de los otros se pierde de la vista).

### D3 — El journey de tabs estaba derivado de la implementación (JOURNEYS.md §9)

`tests/journeys/tabs.spec.ts:23-31`:

- no exige que existan **dos** inputs (`toHaveCount(2)`), así que pasa con uno solo;
- escribe en `inputs.first()`, es decir en la pestaña 1, no en la nueva;
- la aserción `.not.toContain("\ndos\n")` de `:29` es **vacua**: en ese punto `dos` todavía no
  se escribió.

Resultado: el journey pasa sobre el producto roto. Esto es el oráculo circular que
`JOURNEYS.md` §9 prohíbe: el test se escribió leyendo el código en vez del criterio.

### D4 — AC-6 cuenta pestañas como si fueran sesiones

Con el defecto, 12 «sesiones» son 12 panes y **1** sesión real. Además el error
`too_many_sessions` se setea en la UI (`WorkspaceView.tsx:50`), no viene del núcleo
(`TooManySessions`) como pide el alcance.

### D5 — AC-7 no verificable en esta ronda

Requiere build release, display y medición de PSS (`docs/memory.md`). Y con el defecto, «6
terminales» abiertas como pestañas mediría **1** sesión: la evidencia anterior de AC-7 no
puede darse por buena hasta que el defecto esté corregido. **Hay que re-medir.**

### Conformes (verificados operando)

- **AC-1** (unit, 22 tests): invariantes de ≥1 pestaña y un solo foco. OK.
- **AC-4 y AC-8** (splits): operé split right/down, panes independientes (`echo` en uno no
  aparece en el otro), y el separador mueve la proporción real (`aria-valuenow` 50→55) con
  límites 20/80. OK, salvo el colapso al abrir pestaña (D2).

## Reparación (ronda 3, 2026-12-05)

Orden seguido al pie del runbook: **primero el journey, después el fix**, con mutación
confirmada.

1. **Repro operado** (`VITE_IPC=fake`, Playwright): con 2 pestañas, `textbox count: 1`, `panels:
   1`, y `dos` aparecía en la pestaña 1. Confirmado D2.
2. **Journey endurecido** (`tests/journeys/tabs.spec.ts`): exige `panels == 2` con 2 pestañas,
   escribe en la pestaña activa, afirma que `hola`/`dos` **no** se cruzan al alternar, y AC-5
   exige que la sesión restante **siga respondiendo** a `echo sigue` sin heredar `dos`.
3. **Mutación confirmada:** contra el código viejo los 3 journeys fallan
   (`Expected 2, Received 1` en `.terminal-pane`). Log: `artifacts/mutation/tabs-before-fix.log`.
4. **Fix** (`ADR/0004`): la sesión pertenece al pane (`features/terminal/sessions.ts`); todas
   las pestañas quedan montadas en una capa del grid y las inactivas usan `visibility: hidden`;
   el límite lo impone el núcleo (`TooManySessions`) y el workspace deshace el pane rechazado
   (`rollbackPane`).
5. **`./scripts/check --full` verde:** 48 tests Vitest (incluye `rollbackPane`, el doble IPC y
   el adaptador nativo), 11 Rust, 7 journeys, cobertura global **98.88 %** (modelo 100 %
   líneas), `operated=100.0`.
6. **AC-7 re-medido** en release con sesiones reales (`DISPLAY=:99`/Xephyr, compositing off por
   `ADR-0003`), 3 corridas con 30 s idle: 1 terminal **156.4 / 156.2 / 156.2 MB**; 6 terminales
   con scrollback lleno (2.100 líneas) **242.3 / 242.4 / 242.4 MB**; **costo marginal ≈ 17.2
   MB** (≤ 30). Escenarios verificados con **6 procesos `bash`** (6 sesiones reales, no una).
   Cumple ≤ 400 MB y ≤ 30 MB marginal.

**Deuda declarada (no bloquea):** dividir/colapsar un split remonta la vista del pane afectado;
la sesión PTY sobrevive pero el buffer visual de xterm se recrea hasta la salida siguiente
(detalle en `ADR/0004`). Preexistente y fuera de los AC de esta tarjeta.

## Verificación independiente (ronda 4, 2026-12-06)

`./scripts/verify CARD-0002-tabs-and-splits --model moonshotai/kimi-k3.1-pro --max-turns 90`
sobre `8bdf413`. Veredicto: **rechazar** (esta vez sí es un juicio; `outcome=rechazar`,
`runnerExit=0`). Hallazgos, todos reales:

- **AC-4 (defecto):** dividir un pane borraba el scrollback visible del pane original. La
  sesión PTY sobrevivía, pero el árbol de componentes cambiaba de forma (hoja → split) y React
  remontaba el `TerminalView` original.
- **Journey faltante:** el journey de splits escribía antes de dividir pero no afirmaba que la
  salida **siguiera** en el pane original.
- **Viewport angosto (exploratorio):** a 320 px, con 10 pestañas y un split, había 1393 px de
  `scrollWidth` y los controles quedaban fuera de pantalla. La barra lateral fija (14 rem) más
  la barra de pestañas sin scroll propio.
- **Alcance declarado sin entregar:** reordenar pestañas y cerrar un pane individual figuraban
  en el alcance, pero la UI no los ofrecía y no tenían AC ni journey.

## Reparación (ronda 5, 2026-12-06)

Orden del runbook: **journeys que fallan primero, después el fix**; mutación confirmada.

1. **Journeys nuevos, contra el código viejo:** `AC-11` (dividir conserva el scrollback) y
   `AC-12` (viewport angosto) fallan con `8bdf413`. Log:
   `artifacts/mutation/splits-before-fix2.log`.
2. **Fix estructural (`ADR/0005`):** los panes se renderizan como **lista estable** posicionada
   por geometría (`PaneLayer` + `layoutPanes`), no como componentes anidados. La identidad de
   cada pane es su `PaneId`; dividir/colapsar cambia rectángulos, no monta ni desmonta panes.
3. **Controles que faltaban:** reordenar con `Alt+←`/`Alt+→` (modelo `moveTab`) y cerrar el pane
   enfocado (botón «⊟», modelo `closePane` ya existía). Journeys `AC-9` y `AC-10`.
4. **Viewport:** la barra lateral se colapsa bajo 40 rem; la lista de pestañas tiene scroll
   propio y los controles viven en un bloque `flex: 0 0 auto` que no se sale.
5. **Gate:** `./scripts/check --full` verde — 55 Vitest, 11 Rust, **10 journeys**, cobertura
   global **98.99 %** (modelo 100 % líneas), `operated=100.0`.
6. **AC-7 re-medido con el render nuevo** (release, Xephyr, compositing off, 30 s idle, 3
   corridas): 1 terminal **155.0 / 155.0 / 155.0 MB**; 6 terminales con scrollback lleno
   **234.7 / 234.2 / 234.2 MB**; **marginal ≈ 15.8 MB** (≤ 30). Verificado con 6 procesos
   `bash` reales. El DOM por pane no subió el PSS.

## Verificación independiente (ronda 5, 2026-12-06)

`./scripts/verify … --model moonshotai/kimi-k3.1-pro --max-turns 90` sobre `14b9255`.
Veredicto: **rechazar** (`outcome=rechazar`). Un hallazgo real:

- **D9 — títulos de pestaña derivados del índice.** Con dos pestañas, `Alt+←` dejaba ambas
  rotuladas «Terminal 2»: la pestaña inicial tenía título vacío y la UI lo resolvía por
  **posición** (`WorkspaceView.tsx:105`), mientras la nueva conservaba su título. La identidad
  visible de una pestaña no puede depender de dónde está. El journey AC-9 solo afirmaba
  `aria-selected` y salida, no los títulos.

## Reparación (ronda 6, 2026-12-06)

- **Título fijo al crear**, nunca derivado del índice: la pestaña inicial nace con su título;
  una nueva toma el mayor número usado + 1 (no el conteo, que se repetiría al cerrar una del
  medio). Reordenar no rebautiza ni duplica nombres.
- **Journey AC-9 endurecido:** afirma los títulos de las tres pestañas antes y después de
  `Alt+←`, que no hay duplicados, y que la sesión/`aria-selected` se conservan. **Mutación
  confirmada:** con el título por índice, el journey falla (`Terminal 3` esperado, `Terminal 2`
  recibido).
- **Gate:** `check --full` verde — 55 Vitest, 11 Rust, **10 journeys**, cobertura 98.99 %.

## Verificación independiente (ronda 6, 2026-12-06)

Sobre `cec99d4`. Veredicto: **rechazar**. Un hallazgo real:

- **D10 — el atajo de reordenar no era global.** Con el foco en la terminal, `Alt+←` no
  reordenaba y **se escribía como secuencia de escape** (`ESC[1;3D`) en la sesión. El listener
  estaba en el botón de la pestaña, así que solo funcionaba tras enfocarlo. El journey forzaba
  ese foco y por eso no lo veía.

## Reparación (ronda 7, 2026-12-06)

- **Reordenar es un atajo de ventana** (listener en `keydown` con `capture`, antes que xterm).
  Binding `Ctrl+Shift+PageUp/PageDown` (el de terminales; `Alt+←` choca con readline en bash).
- **AC-9 ejecuta el atajo desde el `textbox` de la terminal** y afirma: nuevo orden, títulos sin
  duplicados, la pestaña activa conserva su salida y **no aparecen secuencias de escape**.
  **Mutación confirmada:** sin el listener global, el journey falla (`Terminal 3` esperado,
  `Terminal 2` recibido).

## Reparación (ronda 8, 2026-12-13)

La ronda 7 rechazó D11 y D12. Se repararon con el orden del runbook: **journeys que fallan
primero, después el fix**; mutación confirmada contra `1619561`.

1. **Journey AC-9 desde el texto del criterio:** ejecuta `Alt+←` y `Alt+→` con el foco en el
   `textbox` y afirma orden, título, pestaña activa, conservación de salida y ausencia de
   `ESC[1;3D`/`ESC[1;3C`. Deja el alias `Ctrl+Shift+PageUp/PageDown` cubierto.
2. **Journey AC-12 en español:** `test.use({ locale: "es-ES" })`; el fixture `t` resuelve los
   selectores desde `es.json` según el locale del contexto. A 320 px con 10 pestañas y split
   exige `scrollWidth <= clientWidth` y las cajas de los controles dentro del viewport.
3. **Mutación confirmada** (`artifacts/mutation/d11-d12-before-fix.log`): con `1619561`,
   AC-9 falla (`Expected "Terminal 3", Received "Terminal 2"`) y AC-12 español falla con
   `overflow = 2`.
4. **Fix D11:** el listener global de captura atiende `Alt+←/→` además de
   `Ctrl+Shift+PageUp/PageDown`; ambos hacen `preventDefault`/`stopPropagation` para que xterm
   no reciba el escape.
5. **Fix D12:** en `app.css`, la regla base `.app-rail` va antes de la media query. Antes, la
   regla posterior de misma especificidad volvía a `display:flex` y anulaba el colapso; con
   «Explorador» el documento desbordaba 2 px.
6. **Gate:** `./scripts/check --full` → **verde** (exit 0): 55 Vitest, 11 Rust, **11
   journeys**, cobertura global 98.99 %, `operated=100.0`.

## Estado

- **Hecho (rondas 3 y 5):** D2 (una sesión por pane). D3 (journey derivado del criterio, con
  mutación). D4 (límite del núcleo + `rollbackPane`). D5 (AC-7 re-medido con sesiones reales).
  Ronda 4: dividir ya no pierde el scrollback del pane original (`PaneLayer`/`layoutPanes`,
  `ADR/0005`), hay reordenar (AC-9) y cerrar pane (AC-10), y a 320 px no hay overflow (AC-12).
- **Hecho (ronda 8):** D11 (AC-9 ahora responde a `Alt+←/→` desde la terminal, sin filtrar
  escape) y D12 (sin overflow a 320 px en español, con journey propio). Ver § «Reparación
  (ronda 8)».
- **Verificación ronda 8:** `0` (**mergear**) sobre `54133f7`; los 12 criterios conformes.
  Evidencia: `artifacts/verify/CARD-0002-tabs-and-splits-54133f76a9dd10af98fb9510a97e9c03f31cce6a.json`.
- **Hecho (cierre):** verificación `0` y merge squash a `develop` (2026-12-13). Tarjeta
  `done`; la rama `slice/CARD-0002-panes-tabs` queda como historial.
- **Archivos tocados (ronda 8):** `src/features/workspace/WorkspaceView.tsx`,
  `src/app/app.css`, `tests/fixtures/journey.ts`, `tests/journeys/{tabs,splits}.spec.ts`.
- **Archivos tocados (ronda 3):** `src/features/terminal/{TerminalView.tsx,sessions.ts}`,
  `src/features/workspace/{WorkspaceView.tsx,workspace.css,model.ts,model.test.ts}`,
  `src/shared/ipc/{terminal.ts,terminal.test.ts,terminal.native.test.ts}`,
  `tests/journeys/tabs.spec.ts`, `ADR/0004-session-owned-by-pane.md`,
  `docs/{memory.md,estado.md,review-packet.md}`.
- **Preguntas abiertas:** el arrastre para reordenar pestañas sigue fuera de alcance.

## Runbook de reparación (para el agente de warpy)

Orden obligatorio: **primero el journey, después el fix.** Al revés se escribe el test contra
la propia implementación, que es exactamente D3.

1. **Reproducir el defecto a mano** antes de tocar nada. `VITE_IPC=fake`, `echo hola`, «New
   tab», y confirmar con los ojos que hay un solo textbox. Sin esto no sabés si arreglaste D2
   o algo más.
2. **Endurecer el journey** (`tests/journeys/tabs.spec.ts`). Debe exigir:
   - `await expect(ui.inputs).toHaveCount(2)` tras abrir la segunda pestaña;
   - escribir en `ui.inputs.nth(1)`, no en `.first()`;
   - que `dos` aparezca en `inputs.nth(1)` **y no** en `inputs.nth(0)`;
   - para AC-3: alternar y afirmar que `hola` sigue en la 1.ª y `dos` en la 2.ª;
   - para AC-5: cerrar la 2.ª y afirmar que la 1.ª **sigue respondiendo** a un `echo nuevo`
     (no solo que el panel se ve).
3. **Confirmar que el journey nuevo FALLA con el código actual.** Ese es el gate de verdad: un
   journey que no puede fallar no prueba nada. Guardar la salida como evidencia (es la mutación
   de D3).
4. **Aplicar el fix.** Mínimo, por orden de necesidad:
   - **`key` por pestaña y pane**: envolver el `renderLeaf` en un contenedor con
     `key={`${tab.id}:${pane}`}` para que React desmonte/monte el `TerminalView` al cambiar de
     pestaña. El `id` de pane es único global (`nextId("pane")` con contador de módulo), así que
     alcanza. Sin esto, el componente se reutiliza pase lo que pase.
   - **`sessionKey` real**: incrementar `sessionKeys` cuando se crea un pane, en vez del
     `set(pane, 0)` de `WorkspaceView.tsx:78`. Hace explícito el remount y sirve si más adelante
     querés recrear una sesión sin cambiar de pane.
   - **`terminal_close` al cerrar pestaña**: verificar que cerrar pestaña libera su sesión y no
     la de las demás (AC-5).
5. **Correr `./scripts/check --full`** y confirmar los journeys nuevos en verde.
6. **Re-medir AC-7** con release + compositing off según `docs/memory.md`. Con el fix, «6
   terminales» son 6 sesiones reales; la cifra anterior no aplica.
7. **Volver a verificar:**
   ```sh
   ./scripts/verify CARD-0002-tabs-and-splits --model <otro modelo>
   ```
   Solo pasar a `qa` si sale `0` (mergear) o `2` (revisar).
8. **No mergear con el veredicto en `rechazar`. No usar `--force`.**

Regla que esta ronda deja: un journey que se escribe leyendo el componente valida el bug. Se
escribe leyendo el criterio de aceptación.

## Estimación

L
