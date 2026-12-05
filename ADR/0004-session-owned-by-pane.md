# ADR-0004: La sesión pertenece al pane; las pestañas quedan montadas

- **Estado:** aceptado
- **Fecha:** 2026-12-05
- **Decisores:** humano (dueño del producto)
- **Reemplaza a:** —

## Contexto

`ADR/0002` fija como palanca de memoria «renderizar solo lo visible; pausar el renderer de
paneles ocultos». La implementación de CARD-0002 la llevó al extremo: `WorkspaceView`
renderizaba **solo la pestaña activa**. Con una pestaña activa por vez, React reutiliza el
mismo `<TerminalView>` (mismo tipo, misma posición) al cambiar de pestaña, el efecto de
montaje no vuelve a correr y **la sesión PTY es una sola y compartida** para todas las
pestañas. La verificación de la ronda 2 lo confirmó operando la app: con dos pestañas hay un
solo `textbox`, y la salida de una aparece en la otra (defecto D2). Además, al desmontar la
vista de una pestaña, su sesión moría aunque la pestaña siguiera existiendo en el modelo.

El modelo (`features/workspace/model.ts`) ya define la identidad correcta: cada **pane** tiene
un `PaneId` único global (`nextId("pane")`) con su propia sesión. Lo que fallaba era el
**ciclo de vida**: la sesión vivía atada al montaje del componente, no a la existencia del
pane.

## Decisión

La sesión PTY pertenece al **pane**, no al componente que lo muestra:

1. Un registro (`features/terminal/sessions.ts`) mapea `PaneId → Promise<SessionId>`. La
   sesión se crea la primera vez que el pane se monta y se libera (`terminal_close`) cuando el
   pane se cierra o se deshace.
2. **Todas las pestañas quedan montadas** en la misma celda de un `grid`. Alternar de pestaña
   solo cambia qué capa es visible; no desmonta la vista ni mata la sesión.
3. Las capas inactivas se ocultan con `visibility: hidden`, **no** con `display: none` ni
   desmontando. Motivos:
   - conserva la geometría que mide `FitAddon` (con tamaño cero, xterm colapsa a 2×1 y
     perdería el tamaño real al volver a la pestaña);
   - el navegador no pinta ni compone una capa `hidden`, y su contenido queda fuera del árbol
     de accesibilidad y de `getByRole`. Es la forma de «pausar el renderer de lo oculto» que
     `ADR/0002` pide, sin destruir el estado.
4. La sesión se reusa ante un remontaje del mismo pane (React `StrictMode` monta, desmonta y
   remonta los efectos en desarrollo): sin esto, el doble montaje abriría dos sesiones y la
   pestaña 12 chocaría con el límite del núcleo por un artefacto de desarrollo.
5. El **límite de sesiones lo impone el núcleo** (`TooManySessions`): la UI no cuenta panes por
   su cuenta. Si el núcleo rechaza un `spawn`, el workspace **deshace** el pane (colapsa el
   split o elimina la pestaña recién creada) y muestra el error del núcleo; nunca queda un pane
   fantasma (D4).

## Consecuencias

- **Positivas:** cada pestaña tiene su sesión real; alternar conserva la salida (AC-3); cerrar
  una pestaña libera solo su sesión (AC-5); el error de límite viene del núcleo (AC-6/D4). El
  modelo de panes ya era correcto; esto alinea el ciclo de vida con él.
- **Negativas:** con N pestañas hay N `Terminal` de xterm instanciados aunque estén ocultos. El
  costo lo acota el scrollback por terminal (`MEMORY_BUDGET.scrollbackLines`, 2.000 líneas) y
  el tope de 12 sesiones; se re-mide en `docs/memory.md` (escenario 6 tabs). No hay pausa del
  renderer más allá de que la capa `hidden` no se pinte.
- **Negativas (deuda declarada):** dividir o colapsar un split **reestructura el árbol de
  panes**, y React desmonta y vuelve a montar la vista del pane afectado. La sesión PTY y su
  estado sobreviven (viven en el registro), pero el `Terminal` de xterm se recrea: la vista
  aparece vacía hasta la salida siguiente, aunque el shell sigue operativo (tipear responde).
  Es el comportamiento previo a este ADR (antes además se abría una sesión nueva). Arreglarlo
  requiere mantener el `Terminal` de cada pane fuera del árbol de layout (portales a un
  contenedor estable). Deuda con dueño, fuera del alcance de CARD-0002.
- **Neutras:** no cambia el borde IPC ni el contrato con Rust; solo el ciclo de vida en la UI.
  El DOM tiene un contenedor por pestaña en vez de uno solo.

## Alternativas consideradas

| Alternativa | Por qué no |
| --- | --- |
| `key` por pestaña+pane y remontar la vista | Al cambiar de pestaña desmontaría la vista: mata la sesión o la recrea, perdiendo la salida (rompe AC-3) y gastando un `spawn` por cambio. |
| Desmontar pestañas inactivas y **re-adjuntar** su sesión a un nuevo xterm | Requiere replay desde el ring del núcleo por sesión; hoy el ring no se re-emite al suscribirse y el renderer aún no soporta re-attach. Deuda, no v1. |
| `display: none` para las capas ocultas | Anula la geometría: `FitAddon` mide 0 y xterm queda en 2×1 al volver. |
| Limitar el número de pestañas **en la UI** | Duplica el invariante del núcleo y es justamente D4: el límite debe venir de `TooManySessions`. |

## Verificación

- Journey `tests/journeys/tabs.spec.ts`: AC-2/AC-3 (dos panes montados, salidas aisladas y
  persistentes al alternar), AC-5 (cerrar libera solo su sesión), AC-6 (el 13.º pane se rechaza
  y al cerrar uno vuelve a ser posible).
- Unit: `model.test.ts` cubre `rollbackPane`; `terminal.test.ts` / `terminal.native.test.ts`
  cubren el límite y la traducción de `TooManySessions`.
- Memoria: escenario «6 tabs» re-medido en release con compositing off (`docs/memory.md`).

## Referencias

- `ADR/0002-local-first-memory-budget.md` (palanca «renderizar solo lo visible»)
- `ARCHITECTURE.md` §1.4 (una sola webview) y §8 (memoria)
- `docs/cards/CARD-0002-tabs-and-splits.md` § «Verificación independiente (ronda 2)» (D2–D4)
