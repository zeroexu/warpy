# Estado y continuidad

> Documento para retomar el proyecto en una sesión nueva, por una persona o por un agente.

## Cómo retomar

1. Leer, en este orden:
   - `ARCHITECTURE.md` (qué es el sistema y qué no se negocia)
   - `docs/product.md` y `docs/roadmap.md` (qué se construye y en qué orden)
   - `CONVENTIONS/tauri.md` (cómo se organiza el código)
2. `git log --oneline` para ver el último punto de partida.
3. Verificar el árbol:

   ```bash
   ./scripts/check
   ```

4. Leer la tarjeta en curso y su `## Estado`.
5. Continuar desde el "Próximo paso".

## En curso

- **CARD-0003a** (parser OSC 133 en el núcleo) **`done`**, mergeada a `develop`
  (2026-12-15). Parser puro en `modules/terminal/domain/osc133.rs` (A/B/C/D, exit code,
  bloques con comando/salida, `FreeOutput` sin marcadores, captura acotada de 64 KiB
  compartidos entre comando y salida); `ServiceSink` lo alimenta y emite
  `terminal://block/<id>`. La verificación ronda 1 rechazó por UTF-8 partido entre chunks y
  la ronda 2 por el tope aplicado por campo; la ronda 3 dio **`0` (mergear)** sobre `3b1894d`.
- **CARD-0008** (la terminal llena su pane) **`done`**, mergeada a `develop` (2026-12-14). Al
  operar la app aparecía un área muerta debajo del `terminal-resizer`: el viewport tenía
  altura fija (24 rem). Se retiró el resizer por pane (redundante con la ventana y los splits)
  y el viewport usa `flex: 1`. Los 3 journeys fallan contra `develop` (mutación en
  `artifacts/mutation/card-0008-before-fix.log`) y pasan con el fix. La verificación ronda 1
  rechazó porque AC-3 no ejercitaba la independencia de salidas; la ronda 2 dio **`0`
  (mergear)** sobre `86d5d0d`.
- **CARD-0002** (pestañas y splits) **`done`**, mergeada a `develop` (2026-12-13). La ronda 8
  de verificación independiente dio **`0` (mergear)** sobre `54133f7`: los 12 criterios
  conformes. Las rondas 2–7 destaparon D2–D12 (sesión por pane, journey circular, límite del
  núcleo, AC-7, remontaje al dividir, títulos de pestaña, atajo global, binding de AC-9 y
  viewport en español); todas reparadas con mutación confirmada.
  - **D2 (una sola sesión compartida): corregido.** La sesión ahora pertenece al pane
    (`features/terminal/sessions.ts`), todas las pestañas quedan montadas en capas del grid y
    las inactivas usan `visibility: hidden` (`ADR/0004`). Alternar conserva la salida (AC-3) y
    cerrar libera solo su sesión (AC-5).
  - **D3 (journey circular): corregido.** `tests/journeys/tabs.spec.ts` se reescribió desde el
    criterio; su mutación se confirmó contra el código viejo (`artifacts/mutation/`).
  - **D4 (límite en la UI): corregido.** El `TooManySessions` lo impone el núcleo (doble IPC y
    adaptador nativo); la UI deshace el pane rechazado con `rollbackPane`, sin pane fantasma.
  - **D5 (AC-7): re-medido con sesiones reales.** 1 terminal 156.2 MB; 6 terminales con
    scrollback lleno 242.4 MB; marginal ≈17.2 MB (≤ 30). Ver `docs/memory.md`.
  - **Gate:** `./scripts/check --full` verde (55 Vitest, 11 Rust, 10 journeys, cobertura
    98.99 %, `operated=100.0`).
  - **Ronda 5:** dividir/colapsar ya no remonta el pane (`PaneLayer`, `ADR/0005`, AC-11); hay
    reordenar (AC-9) y cerrar pane (AC-10); a 320 px no hay overflow (AC-12).
  - **Ronda 6:** el título de pestaña se fija al crear y no depende de la posición; reordenar
    no duplica nombres (D9, AC-9 endurecido con mutación).
  - **Ronda 7:** reordenar es un atajo de ventana (`Ctrl+Shift+PageUp/Down`) que funciona desde
    la terminal sin filtrar escape (D10, AC-9 endurecido con mutación).
  - **Ronda 8:** AC-9 responde al binding aprobado `Alt+←/→` desde el `textbox` (alias
    `Ctrl+Shift+PageUp/Down` conservado) y AC-12 tiene journey a 320 px en español
    (`test.use({ locale: "es-ES" })`). Mutación confirmada contra `1619561`
    (`artifacts/mutation/d11-d12-before-fix.log`); `check --full` verde (11 journeys).
- **CARD-0001** (panel de terminal con PTY real) **`done`**, mergeada a `develop`
  (2026-11-29, `7df9fba`). Ronda 2 conforme: D1/D2/D3 mueren, AC-1..AC-4 operados, AC-5 con
  compositing off (`ADR/0003`, 159.0 MB).

## Fábrica sincronizada (2026-12-05)

El repo `~/Github/software-factory` avanzó con tres fixes que la sincronización con warpy
destapó (`b16d7eb`). Estado en este repo:

- **Ya presentes y verdes:** los scripts `check`, `card-check`, `operated`, `verify`, `route`,
  `ratchet` y `criteria-review` coinciden con las plantillas nuevas. `check` acepta el JSON de
  Jest/Vitest y lee el exit real de la cobertura (no el de `tee`); `operated` solo cuenta
  slices **cerradas** y reporta las abiertas aparte. `JOURNEYS.md` tiene el nivel `manual`.
- **Sincronizado en esta sesión** (huecos que quedaban):
  - `docs/card.md`: `manual` y `métrica` en el enum de nivel/oráculo.
  - `.commandcode/commands/hito.md`: paso `criteria-review` por tarjeta antes de aprobar.
  - `docs/check.md`: sección de `card-check` y `check.test`, y contrato de cobertura con JSON.
  - `.commandcode/hooks/criteria-review.sh` + cableado en `settings.json` (advisory).
- **Pendiente de sincronizar** (menor, no bloquea): el `bootstrap.sh` de la fábrica tiene un
  cambio de `.gitignore` sin commitear (`test-results/`, `playwright-report/`, `.vite/`).

### Sincronización 2026-12-13

La fábrica sumó el **modelo visual de la slice** y el **cockpit**. Instanciado en warpy:

- `docs/card.md`: sección `## Modelo` (contextos, reusa, flujo, API, navegación y boceto
  Mermaid), advisory y omitible.
- `.commandcode/commands/{hito,next}.md`: pasos de `## Modelo` y recorte con
  `/cockpit . 8787 1420 --card <tarjeta>`.
- `.commandcode/commands/cockpit.md` y `.commandcode/commands/bootstrap.md` (con
  `<FACTORY_REPO>` resuelto a `~/Github/software-factory`). El pendiente de `bootstrap.md`
  queda cerrado.
- `src/design/stylelint.config.mjs`: se permite BEM (`selector-class-pattern`), como documenta
  `CONVENTIONS/ui-web.md`.
- Ya estaban al día: `.gitignore` (`test-results/`, `playwright-report/`, `.vite/`),
  `playwright.config.ts` (el reporte HTML ya vive fuera de `outputDir`) y los scripts
  `check`/`card-check`/`verify`/`operated`/`ratchet`/`route`/`criteria-review`.

## Próximo paso

**No hay slice en curso.** CARD-0003a quedó `done` (verificación ronda 3: `0`). Siguiente:
intake de **CARD-0003b** (bloques de comando en la UI).

1. Aprobá los criterios de CARD-0003b: `./scripts/criteria-review CARD-0003b` (advisory);
   `card-check` ya está verde.
2. Creá `slice/CARD-0003b-command-blocks-ui` desde `develop` actualizado.
3. Consumí los eventos `terminal://block/<id>` del núcleo y renderizá cada comando como
   bloque con duración, exit code y copia de la salida.

Evidencia del cierre de CARD-0002:
`artifacts/verify/CARD-0002-tabs-and-splits-54133f76a9dd10af98fb9510a97e9c03f31cce6a.json`.

> La ronda 4 sí emitió juicio (rechazar) y la ronda 5 lo reparó. Recordatorio: si una corrida
> muere por cuota o por tope de turnos, `scripts/verify` registra `"outcome":"error"` /
> `"verdict":"no-verificable"`, no `rechazar` (`docs/verify.md`).

**Alcance partido en tarjetas de una sola intención** (`SLICING.md` §1), escritas y con
`card-check` verde; faltan aprobación de criterios (`todo`) y `criteria-review` (usa modelo):

- `CARD-0003a` (parser OSC 133, núcleo) → `CARD-0003b` (bloques en la UI).
- `CARD-0004a` (política de atención, núcleo) → `CARD-0004b` (badges y aviso del sistema).
- `CARD-0005` (`warpy notify`, socket local y hooks).
- `CARD-0006`/`CARD-0007` (árbol de archivos, editor) siguen en el roadmap sin intake.

Deudas declaradas, no bloquean:
  - Cobertura del diff estructural en UI React (CARD-0001 y CARD-0002); atacar en una slice de
    testing (component tests + journey instrumentation).
  - Journey del binario nativo (Tauri WebDriver) — slice de infraestructura de test.

## Definición de hecho

Una tarea está terminada cuando: `./scripts/check` verde, criterios de aceptación marcados,
evidencia linkeada y, si cambió una decisión estructural, ADR escrito.

Si algo no se puede verificar (p. ej. notificaciones del sistema en CI), se dice
explícitamente y se registra como deuda con dueño.

## Pendiente / fuera de alcance

- Journey del binario nativo (Tauri WebDriver) — deuda de infraestructura de test.
- Escenario de salida grande (10 MB) medido cualitativamente en CARD-0001; falta medirlo de
  forma numérica como escenario de `docs/memory.md`.
- Cobertura Rust (`cargo llvm-cov`).
- Firma y empaquetado (`.deb`, AppImage) — fase de distribución.

## Línea base de memoria

- 2026-11-27, scaffold en dev (Vite + `target/debug/warpy`, sin PTY): **≈ 149 MB PSS** para el
  árbol app + WebKit. Entra en el presupuesto de 180 MB.
- 2026-11-27, CARD-0001 en release (`npx tauri build --no-bundle`), idle 30 s con una
  terminal: **162.5 MB PSS** (≤ 180). En dev la misma escena da 198.8 MB por Vite/HMR.
- 2026-11-29, CARD-0001 re-verificada en release, idle 30 s, una terminal. La variable
  determinante es el **compositing**: con compositing on **182.3 MB** (`:0`) / ~198.6 MB
  (`Xephyr`) → no cumple; con `WEBKIT_DISABLE_COMPOSITING_MODE=1` **~156–157 MB** → cumple.
  El delta está en `WebKitWebProcess`. No lo explica la versión de WebKit.
- 2026-11-29, CARD-0002 (pestañas/splits) en release con compositing off, 3 corridas:
  **1 terminal idle 161.8 MB** · **6 terminales con scrollback lleno (2.100 líneas c/u)
  187.2–188.1 MB** · **costo marginal ~5.1–5.2 MB por terminal**. Presupuesto de `ADR/0002`:
  ≤ 400 MB y ≤ 30 MB marginal → cumple con margen.
- Detalle y desglose: `docs/memory.md`.

## Entorno

- Linux (WebKitGTK 4.1 **2.52.6**, libsoup 3). Al medir AC-5, registrar el modo de
  **compositing** del entorno: es la variable que mueve el PSS ~25–40 MB.
- Rust 1.99 y Node 24 en la máquina de desarrollo.
- `NODE_ENV=production` está seteado en el entorno: `npm i -D` omite devDependencies.
  Usar siempre `npm install --include=dev`.
- No hay daemon `notify-send` verificado todavía; las notificaciones se validan en CARD-0003.
