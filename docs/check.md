# Recetas de `check` por stack

Cada proyecto reemplaza los placeholders de `check.sh` con los comandos reales. El script
debe salir `0` solo si **todo** pasa y, al final, imprimir el bloque de cobertura de
`QUALITY.md` §3.4.

Dos tiers, un solo script:

- `./scripts/check` — rápido: tests, tipos, lint, build, arquitectura, cobertura.
- `./scripts/check --full` — agrega `JOURNEY_CMD`: la capa que **opera** el producto
  (`JOURNEYS.md`).

Reglas comunes:

- Corre desde un checkout limpio, sin pasos manuales.
- No depende de red por defecto; si un test la necesita, se declara.
- Es el mismo comando en local y en CI.
- La cobertura la imprime la herramienta, no una persona.

## Python

```sh
TEST_CMD="python -m pytest -q"
TYPECHECK_CMD="pyright"
LINT_CMD="ruff check ."
BUILD_CMD="python -m build"
ARCH_CMD="lint-imports"
COVERAGE_CMD="coverage run --branch -m pytest -q && coverage json -o coverage.json >/dev/null && python - <<'PY'
import json, sys
d = json.load(open('coverage.json'))['totals']
lines = d['percent_covered']
num = d.get('num_branches') or 0
branches = 100 * d.get('covered_branches', 0) / num if num else 0
print(f'lines={lines:.2f}')
print(f'branches={branches:.2f}')
PY"
```

## Node / TypeScript

```sh
TEST_CMD="npm test"
TYPECHECK_CMD="npx tsc --noEmit"
LINT_CMD="npx eslint ."
BUILD_CMD="npm run build"
ARCH_CMD="npx depcruise --config .dependency-cruiser.js src"
COVERAGE_CMD="npx vitest run --coverage --coverage.reporter=json-summary --silent && cat coverage/coverage-summary.json"
```

Jest es equivalente cambiando el último comando por `jest --coverage
--coverageReporters=json-summary --silent && cat coverage/coverage-summary.json`.

## Rust / Tauri

```sh
TEST_CMD="cargo test"
TYPECHECK_CMD="cargo check"
LINT_CMD="cargo clippy --all-targets -- -D warnings"
BUILD_CMD="cargo build"
ARCH_CMD="cargo test --test dependency_rules"
COVERAGE_CMD="cargo llvm-cov --json | jq -r '\"lines=\\(.data[0].totals.lines.percent)\\nbranches=\\(.data[0].totals.branches.percent)\"'"
```

En Tauri, sumá al `check` la parte del frontend (`tsc --noEmit`, Vitest, build) como pasos
separados o dentro de un `make check` que invoque este script y los comandos de Node.

## React Native

```sh
TEST_CMD="npm test -- --watch=false"
TYPECHECK_CMD="npx tsc --noEmit"
LINT_CMD="npx eslint ."
BUILD_CMD="npx expo export --platform all"
ARCH_CMD="npx depcruise --config .dependency-cruiser.js src"
COVERAGE_CMD="npx jest --coverage --coverageReporters=json-summary --silent && cat coverage/coverage-summary.json"
```

## Journeys (capa de comportamiento)

Se configura una sola variable, y solo si el proyecto tiene superficie operable:

```sh
JOURNEY_CMD="npx playwright test"
```

La receta completa —config, fixtures, selectores y bundle de fallo— vive en
`templates/journeys/` y `CONVENTIONS/e2e-web.md`. Reglas:

- `script/check` sin `--full` **no** corre journeys; `--full` sí. La lentitud no es excusa
  para que sean opcionales, solo para que no estén en el bucle rápido.
- El journey arranca su propia instancia efímera (`webServer`); no se depende de un servidor
  levantado a mano.
- Un fallo debe dejar `artifacts/journeys/` con trace, screenshot, consola y red. Si no lo
  deja, el gate está roto: no el test.
- La verificación de una slice con superficie operada corre `--full` siempre.

## Diff coverage

Se calcula contra la base de la slice (`develop`), no contra `HEAD`. El comando concreto
vive versionado en el repo. Ejemplo genérico:

```sh
# tras generar el reporte de cobertura en formato XML o JSON
diff-cover coverage.xml --compare-branch=develop --json-report coverage-diff.json >/dev/null
```

El bloque final debe incluir `diff_lines=` y `diff_branches=` si el proyecto los mide.

## Validación de tarjetas (`card-check`)

`SLICING.md` §3 exige que cada criterio declare `nivel` y `oráculo`, y que la slice tenga
`## Journeys`. `scripts/card-check` lo verifica sin LLM:

```sh
./scripts/card-check                # valida docs/cards/*.md
./scripts/card-check docs/cards/CARD-0001.md
```

Sale `1` con `archivo:línea: motivo` por cada hallazgo. Es determinista: sin red, sin reloj,
sin modelo.

`nivel` acepta `unit`, `render`, `contract`, `journey` y `manual`; `oráculo` acepta `estado`,
`invariante`, `visual` y `métrica` (con y sin acento). El `manual` es para criterios sin
instrumentación hoy (RAM, latencia de arranque) y exige un procedimiento escrito
(`JOURNEYS.md` §1).

El hook `.commandcode/hooks/card-check.sh` lo corre en `PostToolUse` (matcher `write|edit`)
cuando se escribe una tarjeta, y devuelve el diagnóstico con `exit 2` para que el agente lo
corrija antes de entregar. Para otros archivos devuelve "sin opinión".

## Verificación del propio `check`

`scripts/check.test` prueba el gate. Un gate que nunca falla no es un gate (`ADR-0001`):
todo verde sale `0`, un test roto sale distinto de `0`, una cobertura que no imprime evidencia
parseable (`lines=` o el JSON de Jest/Vitest, `QUALITY.md` §3.4) sale distinto de `0`, una
cobertura que sale distinto de `0` propaga el fallo, y un placeholder sin reemplazar sale
distinto de `0`. Si tocás `check.sh`, corré `./scripts/check.test`.

Y a mano:

1. Corré `./scripts/check` en un checkout limpio: debe salir 0.
2. Rompé un test a propósito: debe salir distinto de 0.
3. Quitá el comando de cobertura: debe avisar, no fingir que midió.
