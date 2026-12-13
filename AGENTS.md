# warpy

## Contexto

Terminal de escritorio local-first para CLIs de agentes: PTY real, sin telemetría,
notificaciones de "esperando input", RAM acotada y editor/árbol de archivos. Stack Tauri 2 +
React + xterm.js + portable-pty; perfil `CONVENTIONS/tauri.md`.

## Cómo se trabaja

- Leer `ARCHITECTURE.md`, `CONVENTIONS/tauri.md`, `FACTORY.md`, `SLICING.md` y `QUALITY.md`
  antes de tocar código.
- **Hay trabajo abierto: CARD-0002 en `wip`.** Antes de empezar, leé
  `docs/prompts/notas-card-0002.md`: es el traspaso de la sesión que la rechazó, con el repro,
  la causa y el orden de reparación.
- Antes de implementar: una slice con criterios de aceptación **aprobados**.
- Verificar con `./scripts/check` (o `make check`). Un solo comando, verde o rojo.
- Si la slice tiene superficie operable, `./scripts/check --full` y un journey por criterio
  de UI (`JOURNEYS.md`). Un test de render **no** cubre una interacción.
- No se cierra una slice sin evidencia (comando, resultado, sha, bundle de fallo).
- Recuperar el contexto con `docs/estado.md` o el `## Estado` de la tarjeta.
- Una decisión estructural se registra en `ADR/` **antes** de implementarla.
- Verificar una slice con `./scripts/verify <CARD> --model <otro modelo>` (`docs/verify.md`):
  corre `check --full` y luego un verificador independiente. Sale 0 mergear, 1 rechazar,
  2 revisar, 3 no verificable.
- Antes de aprobar criterios, corré `./scripts/criteria-review <CARD>` (`docs/criteria-review.md`):
  es advisory y avisa si un criterio no es verificable en el nivel que declara.
- Para ordenar la cola de `qa`, corré `./scripts/route --card <CARD>` (`docs/route.md`):
  sugiere carril `auto`/`muestreo`/`humano` según el riesgo. No decide el merge.
- La superficie operada la calcula `./scripts/check --full` (`docs/operated.md`), no se
  escribe a mano.
- Si usás carriles, registrá cada slice en `docs/ratchet.jsonl` con
  `./scripts/ratchet record …`; el escalón se deriva de ahí (`docs/ratchet.md`). No edites
  `docs/lanes.md` sin evidencia: `./scripts/ratchet check` lo detecta.

## Reglas duras

- **Sin telemetría en v1:** no se agrega analytics, crash reporting, actualizaciones
  automáticas ni llamadas de red. Si alguna vez se incorpora telemetría, debe ser propia (sin
  terceros), opt-in, fuera del camino crítico y justificada con ADR.
- **El núcleo vive en Rust.** La UI no toca procesos, PTYs ni el sistema de archivos
  directamente; solo DTOs por IPC.
- **Una sola webview.** Tabs y paneles se renderizan dentro de la misma ventana; nunca una
  webview por terminal.
- **Memoria acotada:** ningún cambio puede romper el presupuesto de `docs/memory.md` sin ADR.
  Scrollback, buffers de salida y cantidad de sesiones tienen límites explícitos.
- No editar `status` a mano ni mover archivos con `mv` si hay tablero.
- No usar `--force` para saltear un gate.
- No escribir números de cobertura o tests a mano.
- No mergear sin `check` verde y evidencia.
- No commitear secretos ni archivos generados.
- No debilitar una aserción ni subir `retries` para que un journey pase.
- Al delegar a un subagente, prependé `docs/prompts/subagent-preamble.md`. No tiene permisos
  destructivos y debe reportar cualquier denegación en su resultado.
- Si la slice toca UI, leé `DESIGN.md` y `CONVENTIONS/ui-web.md`; usá tokens, no hardcodees
  colores ni tamaños, y corré stylelint + check-tokens.
- Si la slice toca texto visible, leé `CONVENTIONS/i18n-web.md`; nada hardcodeado, todas las
  locales actualizadas y `check:i18n` verde.

## Enlaces

- Arquitectura: `ARCHITECTURE.md`
- Stack: `CONVENTIONS/tauri.md`
- Producto: `docs/product.md`
- Roadmap: `docs/roadmap.md`
- Proceso: `FACTORY.md`
- Slices: `SLICING.md`
- Calidad: `QUALITY.md`
- Journeys: `JOURNEYS.md`
- Decisiones: `ADR/`
