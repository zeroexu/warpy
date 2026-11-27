# Autonomía acotada — "yolo seguro"

> Modo de trabajo autónomo: el agente hace casi todo sin pedir permiso, **excepto** lo
> destructivo o irreversible, que pregunta. No es un sandbox: es una política de permisos.

## Cómo funciona

Command Code evalúa cada tool call contra tres listas, en este orden:

```text
deny  →  ask  →  allow
```

- **`deny`** bloquea en **todos** los modos, incluido `yolo`.
- **`ask`** pregunta en **todos** los modos, incluido `yolo` (en `dont-ask` se convierte en
  deny).
- **`yolo`** auto-aprueba todo lo que no haya sido negado o marcado como `ask`.

Por eso "yolo seguro" = `defaultMode: yolo` + reglas `deny` y `ask` para lo agresivo.
El circuito de seguridad de raíz/home (`rm -rf /`, `rm -rf ~`) sobrevive incluso a yolo.

## Tres niveles

| Nivel | Qué incluye | Efecto |
| --- | --- | --- |
| **Auto** | leer, editar, testear, buildear, correr `check`, commits, ramas, merge local | sin preguntas |
| **Ask** | borrar archivos o paquetes, mover archivos, reescribir historia local, matar procesos, tocar manifiestos de dependencias | pregunta |
| **Deny** | rebase, force push, borrar el proyecto o el sistema, editar `.git` o rutas del sistema | bloquea |

## Instalación

**Por proyecto (recomendado para probar):** copiá el template a
`.commandcode/settings.local.json`. Es personal y está gitignoreado.

```bash
cp <FACTORY>/templates/settings.yolo.json .commandcode/settings.local.json
```

**Global (todos los proyectos):** copialo a `~/.commandcode/settings.json`. Ojo: aplica a
todo, incluidos repos donde no querés autonomía.

Si el modo no arranca en yolo, lanzá con `cmd --yolo`.

## Qué queda permitido sin preguntar

- Leer, buscar, editar archivos del proyecto.
- Correr tests, `check`, `check --full`, lint, build, coverage.
- Lanzar el runner de journeys y un servidor efímero local (Playwright, contenedor de test).
- `git add`, `commit`, `branch`, `checkout -b`, `switch`, `merge`, `stash`.
- Instalar dependencias (`npm install`, `pip install`, `cargo add`), salvo que toquen un
  manifiesto marcado como `ask` (§ arriba).

## Qué pregunta (`ask`)

- `rm`, `rmdir`, `unlink`, `shred`, `find -delete`.
- `git rm`, `git clean`, `git checkout --`, `git restore`, `git reset`, borrar ramas/tags,
  `git commit --amend`, `git stash drop`.
- Desinstalar paquetes: `npm uninstall`, `pip uninstall`, `cargo remove`, `apt remove`, etc.
- Editar manifiestos: `package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, lockfiles.
- `mv`, `sudo`, `kill`, `dd`, `docker prune`.
- **Actualizar goldens/snapshots** (`--update-snapshots`, `-u`, `--snapshot-update`): aceptar
  el estado actual como correcto es una decisión, no un arreglo. Si el cambio visual es el
  esperado, lo dice la slice; si no, el agente estaría blanqueando la regresión.

## Qué bloquea (`deny`)

- `git rebase` y `git pull --rebase`.
- `git push --force` / `-f` y reescrituras de historia (`filter-branch`, `filter-repo`).
- `rm -rf` sobre `/`, `~`, el proyecto (`.`, `..`) y directorios del sistema.
- `sudo rm`.
- `Edit` sobre `/etc`, `/usr`, `/bin`, `/var`, `~/.ssh`, `~/.aws`, `~/.gnupg`, dotfiles de
  shell, `.git/**`.

## Límites honestos

- **No es un sandbox.** Las reglas inspeccionan el comando; un script (`python -c
  "shutil.rmtree(...)"`) puede borrar sin que ninguna regla lo vea. Para una garantía real,
  corré en un contenedor/VM con montajes de solo lectura o usá `dont-ask` con una allowlist.
- **`ask` bloquea.** En una corrida desatendida, una operación agresiva espera para siempre.
  Eso es intencional: si querés cero interrupciones, usá `dont-ask` + allowlist.
- **Sub-agentes:** donde el loop principal preguntaría por seguridad, un sub-agente falla
  cerrado (deny). No hereda la posibilidad de preguntar.
- **MCP:** los tools MCP no están cubiertos por estas reglas. Si usás MCP, agregá
  `mcp__servidor__tool` a `deny` o `ask` según el caso.

## Delegación

Un subagente corre el mismo pipeline pero **no puede preguntar**: donde el loop principal
pediría confirmación, falla cerrado. Antes de invocarlo, prependé
`templates/prompts/subagent-preamble.md` (o `docs/prompts/subagent-preamble.md` en el
proyecto) y pedile que reporte cualquier denegación en su resultado.

No delegues operaciones destructivas: mantenelas en el loop principal, donde el `ask` te
llega a vos.

## Ajustar

- Agregá patrones a `deny` para lo que nunca querés.
- Agregá patrones a `ask` para lo que querés confirmar.
- Si un `ask` resulta ruidoso (p. ej. editar `package.json` al agregar una dependencia),
  quitalo de la lista y dejá solo el comando de desinstalación.

La regla de oro: **`deny` para lo irreversible, `ask` para lo destructivo, `allow` para el
resto.**
