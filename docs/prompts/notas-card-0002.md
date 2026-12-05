# Notas para el agente: reparar CARD-0002

> Escritas el 2026-12-05 por una sesión en la fábrica (`~/Github/software-factory`) que
> sincronizó el equipo de verificación con este repo y corrió la ronda 2. El trabajo es tuyo;
> esto es el traspaso, con lo que ya sabemos para que no lo repitas.

## Qué pasó

CARD-0002 estaba en `qa` con el gate verde y **el producto roto**. La ronda 1 de verificación
la aprobó porque revisó el diff y no operó las pestañas. La ronda 2, con
`./scripts/verify`, **rechazó**: con dos pestañas abiertas hay **un solo** textbox, y `hola` y
`dos` aparecen en ambas.

La tarjeta volvió a `wip` en `3319526`. Los AC-2, AC-3 y AC-5 están desmarcados.

## Lo que ya está hecho (no lo rehagas)

- La higiene de la fábrica está en la rama: `scripts/card-check`, `scripts/verify`,
  `scripts/operated`, `scripts/ratchet`, `scripts/route`, `scripts/criteria-review`, y
  `check` ahora valida la cobertura y corre `card-check`/`operated`.
- `.gitignore` cubre `test-results/` y `playwright-report/`. Antes, correr `check --full`
  dejaba el árbol sucio y `verify` marcaba la evidencia como no confiable.
- `JOURNEYS.md` tiene el nivel `manual`, que esta tarjeta ya usaba para AC-7.

## El orden que importa

**Primero el journey, después el fix.** Si arreglás el código y después escribís el test,
estás escribiendo el test contra tu implementación: eso es exactamente D3, y es cómo se coló
este defecto. El runbook completo está en `docs/cards/CARD-0002-tabs-and-splits.md`
§ «Runbook de reparación».

El paso que no se saltea: **confirmar que el journey nuevo falla con el código actual**. Esa
salida es la evidencia de la mutación de D3. Un journey que no puede fallar no prueba nada.

## Donde está el bug

No busques en el modelo (`model.ts` está bien, 22 tests). Está en el render:

- `src/features/workspace/WorkspaceView.tsx:170` — `tab.tree` se renderiza en la misma
  posición React para cualquier pestaña activa, sin `key` por pestaña.
- `WorkspaceView.tsx:29` y `:92` — `sessionKeys` vale `0` para todo pane; en `:78` solo hace
  `set(pane, 0)` si falta, nunca incrementa.
- `src/features/terminal/TerminalView.tsx:135` — el efecto `[ipc, sessionKey]` no vuelve a
  correr, así que no hay nuevo `spawn`.

El fix mínimo es `key` por pestaña+pane. El `id` de pane ya es único global (`nextId("pane")`).
Verificá además que cerrar una pestaña llame a `terminal_close` (AC-5).

## Qué NO hacer

- **No mergear** con el veredicto en `rechazar`. No usar `--force`.
- No debilitar la aserción para que pase. Si el criterio estaba mal, se cambia el criterio y
  vuelve a `todo` para re-aprobación (`SLICING.md` §4).
- No dar AC-7 por bueno con la medición anterior: con el defecto, «6 terminales» eras **una**
  sesión. Re-medí en release con compositing off (`docs/memory.md`).
- No toques `docs/lanes.md` sin evidencia: `./scripts/ratchet check` lo detecta.

## Cómo cerrar

```sh
./scripts/check --full
./scripts/verify CARD-0002-tabs-and-splits --model <otro modelo>
```

El nombre de la tarjeta lleva el slug completo: `verify` no resuelve `CARD-0002` a
`CARD-0002-tabs-and-splits.md`. Si sale `1` (rechazar) o `3` (no verificable), todavía no está.

Para pasar a `qa` hacen falta `0` (mergear) o `2` (revisar). El `2` es legítimo: hay decisiones
que son del humano, no del verificador.
