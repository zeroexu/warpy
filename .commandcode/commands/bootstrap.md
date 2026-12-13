Bootstrap de un proyecto nuevo con la fábrica de software.

Proyecto: ${1:-<nombre>}
Stack: ${2:-<stack>}
Directorio destino: ${3:-./${1:-<nombre>}}
Repo de la fábrica: ~/Github/software-factory

El scaffold es ejecutable: no copies archivos a mano. Corré:

```sh
~/Github/software-factory/templates/bootstrap.sh "${1:-<nombre>}" "${2:-<stack>}" "${3:-./${1:-<nombre>}}"
```

Stacks: `web` (ui-web + e2e-web + i18n-web), `flutter`, `kmp`, `python`, `rn`, `tauri`, o
cualquier perfil de `CONVENTIONS/<perfil>.md`. Se aceptan varios separados por coma
(`tauri,ui-web`). Flags: `--dry-run`, `--force`, `--no-git`, `--with-yolo`.

Después del scaffold:

1. Verificá que la rama actual sea `develop` y que el reporte no haya dado errores.
2. Reemplazá los comandos de `scripts/check` con los reales del stack (recetas en
   `docs/check.md`). Si no los conocés, dejá los placeholders y decilo: no inventes comandos.
3. Si hay journeys: completá `<server start command>` en `playwright.config.ts`, instalá el
   navegador (`npx playwright install chromium`) y borrá el journey de ejemplo.
4. Completá `<setup command>` en `.github/workflows/check.yml`.
5. Creá `ADR/0001-stack.md` desde `ADR/0000-template.md` con el stack, sus consecuencias y
   cómo se verifica.
6. Corré `./scripts/check` y `./scripts/check --full`. Un fallo por placeholder es esperado:
   reportá qué falta.
7. Si hay superficie operable: escribí el primer journey del flujo que hoy revisás a mano,
   con oráculo O1. Rompé el flujo a propósito y comprobá que deja bundle en
   `artifacts/journeys/`.
8. Reportá: archivos creados, perfiles elegidos, estado de `check`/`check --full` y próximo
   paso concreto.

Reglas:

- Un solo stack: no mezcles perfiles que no correspondan.
- No inventes comandos ni marques verde lo que no corriste.
- No commitees secretos, artefactos ni `.commandcode/settings.local.json`.
- Si el destino no está vacío, el script se niega: `--force` solo con confirmación humana.
- No uses `--force` ni saltees gates.
