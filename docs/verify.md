# Verificador headless

`scripts/verify` corre la verificación independiente de una slice sin un humano en el medio.
Es la pieza A de `docs/propuestas/0001` en la fábrica, y el contrato es `QUALITY.md` §6.

La diferencia con `/verify` es la misma que entre una decisión y un ritual: `/verify` es una
sesión que alguien abre; `scripts/verify` es un comando reproducible y auditable que deja
evidencia con sha. Sin esto, la independencia del verificador depende de que alguien se
acuerde de abrir la sesión correcta.

## Qué hace, en orden

El orden no es cosmetico: primero lo determinista, después el juicio.

1. **Exige árbol limpio** y registra `HEAD`. Una evidencia tiene que corresponder a un commit,
   no a un working tree sucio (`verifier.md`: *Evidencia*).
2. **Corre `check --full`.** Si es rojo, el veredicto es `rechazar` sin llamar al modelo. Un
   gate rojo no necesita juicio, necesita un fix.
3. **Llama a `cmd -p`** con un modelo distinto y el playbook `docs/prompts/verifier.md`. El
   verificador compara journeys contra criterios, opera el flujo si hay superficie, y escribe
   el veredicto en JSON.
4. **Verifica que no haya tocado el árbol.** Si el verificador editó código, el veredicto no
   se puede confiar: se rechaza aunque haya dicho `mergear`.

```sh
./scripts/verify CARD-0001 --model zai-org/glm-5.2
```

| Salida | Significa |
| --- | --- |
| `0` | `mergear` |
| `1` | `rechazar` |
| `2` | `revisar` — hay una decisión que un humano debe tomar |
| `3` | no verificable (check rojo, sin veredicto, árbol sucio, el verificador falló) |

`3` es distinto de `1` a propósito: «no pude verificar» no es lo mismo que «verifiqué y falla».
Aplanarlos a un solo rojo es lo que hace que un gate mienta (`QUALITY.md` §6).

Por la misma razón, un **error de ejecución** no se registra como veredicto. El JSON de
evidencia tiene dos campos:

```json
{ "verdict": "rechazar" | "revisar" | "mergear" | "no-verificable",
  "outcome": "rechazar" | "revisar" | "mergear" | "error",
  "runnerExit": 5 }
```

Si el runner no llegó a emitir juicio (límite de uso del proveedor `exit 5`, tope de turnos
`exit 8`, permiso denegado `exit 4`, sin créditos `exit 10`, cualquier otro fallo), el artefacto
dice `"outcome":"error"` y `"verdict":"no-verificable"`, y la salida lo aclara: *no es un juicio
sobre la slice*. Antes decía `"verdict":"rechazar"` con exit `3` y un problema de cuota se leía
como un rechazo técnico del trabajo.

## Por qué `--yolo` y barreras en `deny`

En modo headless, `cmd -p` **bloquea shell y escrituras por defecto**. `--permission-mode
dont-ask` no las habilita: es un allowlist fail-closed para ediciones, y una regla `allow`
tampoco abre el shell. Verificado contra la CLI: la salida es
*“shell_command is not allowed in this mode”*.

El verificador **necesita** shell: si no corre `check --full` y los journeys, no verifica nada.
Por eso usa `--yolo`, y las barreras viven en `deny`, que gana incluso sobre `yolo`:

- `deny` para `git reset --hard`, `git clean`, force-push y `Edit(.git/**)`;
- el verificador corre en un **checkout limpio**, no en el working tree del autor;
- el script **detecta si el verificador cambió el árbol** y rechaza el veredicto.

Si tu versión de `cmd` permite `dont-ask` con reglas `allow` para shell, cambialo: es más
estricto. Mientras no lo haga, `--yolo` + `deny` + detección de árbol sucio es el equivalente,
y está probado (`verify.test`).

## El modelo tiene que ser distinto

`FACTORY.md` §3 pide «distinto modelo o contexto». El script no lo impone —no puede saber qué
modelo usa el worker— pero lo exige el contrato. Regla práctica:

- el worker implementa con el modelo de la sesión;
- el verificador corre con otro (`--model`), y si se puede, con un BYOK local (`--local-only`)
  para que el código no salga de la máquina.

Un verificador con el mismo modelo y la misma evidencia es teatro: no cambia el eje que
importa, que es el de la evidencia (`QUALITY.md` §6).

## Qué NO hace

- **No opera el producto por sí solo.** El modelo lee y ejecuta comandos; si hay UI, la capa
  que «ve» sigue siendo Playwright vía `check --full`. El script lo obliga a mirar, no le da
  ojos nuevos.
- **No arregla nada.** Un hallazgo no se corrige en la verificación: se rechaza con repro y
  el journey que lo habría atrapado (`verifier.md`).
- **No mueve la tarjeta.** Eso lo decide el humano o el `release`.

## Prueba del propio verificador

`scripts/verify.test` prueba cada rama del veredicto con un runner falso, sin gastar tokens:

1. check rojo → `rechazar`, **sin** llamar al modelo;
2. `mergear` → `0`;
3. `revisar` → `2`;
4. `rechazar` → `1`;
5. sin veredicto → no verificable (`3`);
6. el verificador edita el árbol → no confiable (`3`);
7. árbol sucio al empezar → no verificable (`3`);
8. `--dry-run` no escribe artefactos;
9. runner que sale `5`/`8`/`10`/`4` (cuota, turnos, créditos, permiso) → `3`, y el JSON
   registra `outcome=error` / `verdict=no-verificable`, **nunca** `rechazar`;
10. control positivo: un `rechazar` real del modelo sigue saliendo `1` y registrándose como
    `rechazar`.

Un verificador que nunca rechaza no verifica. Si tocás `verify.sh`, corré `./scripts/verify.test`.

## Variables

| Variable | Default | Para qué |
| --- | --- | --- |
| `VERIFY_MODEL` | el modelo de la sesión | modelo del verificador (usá `--model`) |
| `VERIFY_MAX_TURNS` | `40` | tope de turnos |
| `VERIFY_RUNNER` | `cmd` | binario headless (para tests o wrappers) |
| `VERIFY_PROMPT` | `docs/prompts/verifier.md` | playbook del verificador |
| `CHECK_CMD` | `./scripts/check` | comando de verificación |
| `VERIFY_ARTIFACTS` | `artifacts/verify` | evidencia (gitignoreada) |
