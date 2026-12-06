# ADR-0005: Los panes se renderizan como lista estable, no como árbol de componentes

- **Estado:** aceptado
- **Fecha:** 2026-12-06
- **Decisores:** humano (dueño del producto)
- **Reemplaza a:** —

## Contexto

`ADR/0004` fijó que la sesión pertenece al pane y que las pestañas quedan montadas. Aun así,
la verificación de la ronda 4 encontró un defecto: **dividir un pane borraba el scrollback
visible del pane original**.

La causa era estructural, no del ciclo de vida de la sesión. `PaneTree` renderizaba el árbol
de panes **anidando componentes**: una hoja era un `<div>` con su `TerminalView`; un split
envolvía sus dos hijos en ramas nuevas. Dividir una hoja la convertía en una rama, y React
desmontaba el `TerminalView` original porque cambió su **tipo y posición** en el árbol React.
La sesión PTY sobrevivía (vive en el registro de `ADR/0004`), pero el `Terminal` de xterm se
recreaba: el buffer visual quedaba vacío hasta la salida siguiente. Lo mismo al colapsar un
split.

El problema es general: cualquier cambio de la **forma** del árbol de panes remonta las hojas
que siguen existiendo. Un `key` no alcanza, porque React no puede conservar un componente
cuando cambia el tipo de su padre en el árbol.

## Decisión

La UI no anida componentes por la forma del árbol de panes. **Aplana el árbol a posiciones**
(`layoutPanes`) y renderiza los panes como una **lista estable** (`PaneLayer`):

- `layoutPanes(node)` devuelve, por cada hoja, su pane y un rectángulo (`x`, `y`, `width`,
  `height` en fracciones del área); y por cada split, su ruta, orientación, proporción y
  rectángulo.
- `PaneLayer` renderiza un `pane-slot` por pane, con `key={pane}` y posición absoluta según su
  rectángulo; y un handle por split, posicionado sobre el borde que marca la proporción.
- La identidad de cada pane es su `PaneId`, que es estable y único global. Dividir, colapsar o
  redimensionar cambia rectángulos y handles; **no** cambia el conjunto de claves de los panes
  existentes, así que React no los remonta.

El modelo puro del árbol (`model.ts`) no cambia; `layoutPanes` es una función derivada sobre
él. Los journeys operan la misma superficie de roles (`separator`, `log`, `textbox`).

## Consecuencias

- **Positivas:** dividir o colapsar un split conserva el scrollback visible de todos los panes
  (AC-11). El layout es una función pura del modelo, testeable sin DOM (`layoutPanes`).
  Posicionar por geometría también resuelve el resize por separador sin re-anidar.
- **Negativas:** el CSS del área de panes pasa a `position: absolute` con rectángulos en `%`;
  es menos «natural» de leer que `flex` anidado, pero es lo que desacopla la identidad del
  pane de la forma del árbol. Un split profundo apila muchos `pane-slot` absolutos; el costo
  de layout es bajo comparado con remontar un `Terminal`.
- **Neutras:** no cambia el borde IPC, el modelo de datos ni el contrato con Rust. `PaneTree`
  se elimina.

## Alternativas consideradas

| Alternativa | Por qué no |
| --- | --- |
| `key` por pane en el árbol anidado | React no conserva un componente cuando cambia el tipo de su padre (hoja → rama): el remontaje ocurre igual. |
| Replay del buffer al remontar (re-emitir desde el ring) | Requiere que el núcleo re-emita el historial al suscribirse, y aún así parpadea. La causa es el remontaje; se ataca la causa. |
| Portal del `Terminal` a un contenedor estable fuera del layout | Funciona, pero agrega un registro de contenedores y coordinación de tamaño; más piezas que una función de layout pura. |
| Desmontar y recrear con `sessionKey` | Rompe AC-3 (se pierde la salida al alternar) y gasta un `spawn` por gesto. |

## Verificación

- Journey `tests/journeys/splits.spec.ts` AC-11: escribir antes de dividir y afirmar que la
  salida sigue en el pane original después del split. Mutación confirmada contra el código de
  `8bdf413` (falla).
- Unit `model.test.ts` → `layoutPanes`: hoja ocupa el área completa, split reparte por
  proporción, hojas suman área 1 con anidamiento, y la posición de un pane no depende del
  orden de las hojas.
- Journey AC-12 (viewport 320 px) e AC-9/AC-10 (reordenar, cerrar pane).

## Referencias

- `ADR/0004-session-owned-by-pane.md` (la sesión pertenece al pane)
- `src/features/workspace/{model.ts,PaneLayer.tsx,WorkspaceView.tsx}`
- `docs/cards/CARD-0002-tabs-and-splits.md` § «Verificación independiente (ronda 4)»
