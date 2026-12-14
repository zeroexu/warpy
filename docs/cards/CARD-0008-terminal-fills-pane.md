# CARD-0008: La terminal llena su pane

> **Slice:** done · **Aprobada:** sí · **Rama:** `slice/CARD-0008-terminal-fills-pane`
> (mergeada a `develop` el 2026-12-14)

> Aprobada por el humano el 2026-12-13 al operar la app: con una terminal quedaba un área
> muerta debajo del `terminal-resizer`.

## Hipótesis

Si el viewport de xterm ocupa todo el alto útil del pane, desaparece el área muerta que hoy
aparece debajo de la terminal y el tamaño queda gobernado por la ventana y por los separadores
de split (`CARD-0002`). El resizer de altura por pane es redundante con esos dos y confunde:
tiene `cursor: row-resize` pero solo responde al teclado.

## Alcance

- Retirar el resizer de altura por pane (`terminal-resizer`, `paneRem`) de la vista.
- El viewport ocupa el alto restante del pane (`flex: 1`, `min-height: 0`), y xterm reajusta
  filas con el `ResizeObserver` que ya existe.
- Redimensionar sigue disponible por la ventana y por el separador de split.
- Journey que afirma que el viewport llena el pane, también tras redimensionar la ventana y
  en un split.

## Fuera de alcance

- Bloques de comando y OSC 133 (CARD-0003).
- Cambios al modelo de panes/pestañas o al núcleo Rust.
- Memoria: no cambia scrollback, buffers ni cantidad de sesiones.

## Criterios de aceptación

Cada criterio declara nivel y oráculo (`SLICING.md` §3, `JOURNEYS.md` §1–§2).

- [x] AC-1 (nivel: journey · oráculo: estado) Con una terminal, el viewport de xterm ocupa la
      altura útil del pane: su borde inferior coincide con el del pane (tolerancia 2 px) y no
      existe un control de altura por pane (`terminal-resizer`).
- [x] AC-2 (nivel: journey · oráculo: estado) Al cambiar el alto de la ventana, el viewport
      sigue llenando el pane: cambia su altura y su borde inferior sigue coincidiendo con el
      del pane.
- [x] AC-3 (nivel: journey · oráculo: estado) En un split, cada viewport llena su pane
      (borde inferior coincidente) y las salidas siguen independientes.

## Journeys

- AC-1 → `tests/journeys/terminal-pane.spec.ts` — mide los bordes del pane y del viewport y
  exige que no haya `.terminal-resizer`.
- AC-2 → `tests/journeys/terminal-pane.spec.ts` — redimensiona la ventana y repite la
  medición; el alto del viewport debe cambiar.
- AC-3 → `tests/journeys/splits.spec.ts` — divide, mide cada viewport contra su pane y afirma
  que escribir en uno no aparece en el otro.

## Incógnitas

- Ninguna: el `ResizeObserver` + `FitAddon` ya reajustan xterm al cambiar el alto del host.

## Riesgo

- **Bajo.** Solo layout de UI; reversible. No toca el borde IPC ni el presupuesto de memoria.
  Cambia la superficie de AC-4 de CARD-0001: el panel sigue siendo enfocable y redimensionable
  con la ventana y los splits; se retira el control de teclado por pane (redundante).

> **Soporte:** al pasar CARD-0002 a `done`, `operated` la contó y destapó que AC-11 no estaba
> rotulado en ningún `test(...)` (el test de splits ya lo afirmaba, pero con el título `AC-4`).
> Se rotuló como `AC-4/AC-11`, sin cambiar la aserción.

## Evidencia

- **Mutación (rojo antes del fix)** contra `develop`: `artifacts/mutation/card-0008-before-fix.log`.
  AC-1 falla con `terminal-resizer` count 1; AC-2 con la altura fija en 384 px; AC-3 con un
  hueco de 220 px entre viewport y pane. Los 3 journeys fallan.
- **`./scripts/check --full`** → verde (exit 0): 55 Vitest, 11 Rust, **14 journeys**, cobertura
  global 98.99 %, `operated=100.0`. Log: `artifacts/verify/card-0008-check.log`.
- **Fix:** `TerminalView` ya no renderiza `terminal-resizer` ni maneja `paneRem`; el viewport
  usa `flex: 1` con `min-height: 0`. Se retiraron el CSS del resizer, el selector
  `paneResizers` y la clave i18n `terminal.resize.label` (en/es).
- **Verificación ronda 1 (2026-12-14):** **rechazar**. AC-3 declaraba independencia de
  salidas pero el test solo medía bordes; se amplió para escribir en ambos panes y afirmar que
  la salida de uno no aparece en el otro (y que el llenado se mantiene). Re-ejecutado:
  `check --full` verde.
- **Verificación ronda 2 (2026-12-14):** **`0` (mergear)** sobre `86d5d0d`; los 3 criterios
  conformes. Evidencia:
  `artifacts/verify/CARD-0008-terminal-fills-pane-86d5d0dee2f2e41b35cb4f17ccb6b259db7f2cd6.json`.

## Estado

- **Hecho:** viewport llenando el pane; resizer por pane retirado; journeys AC-1/AC-2/AC-3 y
  soporte de trazabilidad de AC-11. Verificación ronda 2: `0` (mergear).
- **Falta:** nada; merge squash a `develop` (2026-12-14).
- **Próximo paso:** intake de CARD-0003a (parser OSC 133).
- **Archivos tocados:** `src/features/terminal/{TerminalView.tsx,terminal.css}`,
  `src/i18n/locales/{en,es}.json`, `tests/selectors/{terminal,workspace}.ts`,
  `tests/journeys/{terminal-pane,splits}.spec.ts`,
  `docs/cards/{CARD-0008-terminal-fills-pane,CARD-0001-terminal-pane}.md`, `docs/estado.md`.
- **Preguntas abiertas:** ninguna.

## Estimación

S
