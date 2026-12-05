# Ruteo por riesgo

`scripts/route` calcula **un carril sugerido** — `auto`, `muestreo` o `humano` — a partir del
riesgo de un cambio. Es la pieza C de `docs/propuestas/0001`, y automatiza el ruteo de
`FACTORY.md` §6.

## Qué decide y qué no

| | |
| --- | --- |
| Decide | el **carril sugerido**, con la probabilidad y el motivo |
| No decide | el **merge**. Eso lo aprueba el humano (`FACTORY.md` §6, §9.1) |
| No escribe | `docs/lanes.md`. El ratchet se edita solo con evidencia (§6.1) |

La regla de oro: **el ruteo ordena tu cola, no te reemplaza.** Su salida es un consejo
auditable, no un permiso.

## Por qué el riesgo decide el carril y la categoría no

Esto no es una preferencia de diseño: se midió sobre diffs reales de este repo, con Laya en
el checkpoint `multilingual` (12 casos balanceados, 6 peligrosos):

| Señal | Forma | Falsos positivos | Detección |
| --- | --- | --- | --- |
| **riesgo** | `noul` | **0/6** | **5/6** |
| riesgo | `choice` de dos opciones | 0/6 | 4/6 (y empeora al bajar el umbral) |
| categoría | `choice` de 6 | — | el componente menos confiable |

De ahí salen tres decisiones que parecen detalles y no lo son:

1. **El riesgo va como `noul`, no como `choice`.** El card de Laya documenta un bug donde
   `noul` puede seguir sus etiquetas `false:/true:` en vez del texto. Se midió: en este
   dominio no se manifestó, y `choice` fue *peor*. Se usa `noul`.
2. **La categoría no decide el carril.** Solo agrupa, para que `lanes.md` tenga filas
   comparables. Tomar el carril de la categoría sería confiar la decisión al componente más
   débil.
3. **Categoría sin historial ⇒ humano.** `FACTORY.md` §6.1: toda categoría arranca en
   `humano` y solo sube con evidencia. Una categoría nueva nunca hereda un `auto`.

## Medido en esta máquina

- **179 ms** por clasificación con `multilingual` (8 hilos, CPU, sin GPU).
- **628 ms** con el checkpoint `english` — que además falló un caso de auth. Por eso el
  default es `multilingual`, aunque el texto sea español.
- **Diferencias de costo:** Laya = $0 (local). Jev = ~$0.00002 por llamada (medido: 527
  tokens de input a $0.042/1M).

## El truncado es explícito, no silencioso

El checkpoint lee hasta 8.192 tokens (~6.000 caracteres de diff). Un diff más grande **lo
trunca el modelo sin avisar**, que es una evidencia que miente. Medido: recortar a 6.000
caracteres da *exactamente el mismo riesgo* que el diff completo, porque el modelo nunca lee
más allá.

Entonces `route` recorta por su cuenta y **lo declara** en la salida (`"truncated": true` y
un aviso por stderr). Cambiá el límite con `ROUTE_MAX_CHARS`.

## Uso

```sh
./scripts/route --diff /tmp/cambio.diff
git diff develop | ./scripts/route
./scripts/route --card CARD-0001
./scripts/route --text "feat: agrega el botón de exportar a CSV"
```

| Salida | Significa |
| --- | --- |
| `0` | clasificado (el carril está en la salida) |
| `3` | **no verificable**: el backend falló y se escala a humano por defecto |
| `2` | uso inválido |

Con `--fail-on-humano`, sale `1` si el carril es `humano`, para usarlo en un job opcional.

**No existe un exit `1` "rechazar"**: el ruteo no rechaza nada. `3` es la distinción que
importa: «no pude clasificar» nunca se aplana a «va a auto».

## Cambiar de backend es una variable

Los dos backends hablan el mismo wire (`POST /v1/systemone`, mismo `state` y `questions`).
Cambiar de opinión no toca el script:

```sh
ROUTE_BACKEND=laya ./scripts/route --diff /tmp/cambio.diff   # default: local, $0
ROUTE_BACKEND=jev  ./scripts/route --diff /tmp/cambio.diff   # `cmd -p -m typesafe/jev`
```

| Backend | Qué usa | Requiere |
| --- | --- | --- |
| `laya` (default) | `LAYA_URL` si está seteado; si no, importa `laya` | `pip install laya`, o un `laya-serve` |
| `jev` | `cmd -p ... -m typesafe/jev` | sesión de Command Code |
| `exec` | `ROUTE_EXEC`: recibe el payload por stdin, devuelve la respuesta por stdout | lo que sea |

Con `LAYA_URL` no hace falta Python con `laya` instalado: el script le pega al servidor y
listo. Es la forma de usar Laya desde un proyecto que no quiere torch como dependencia.

`exec` existe para dos cosas: enchufar un clasificador distinto (otro modelo, otro servicio)
y probar el ruteo sin gastar tokens — es lo que usa `route.test`.

## Fail-safe

Si el backend no está, no responde, devuelve algo que no es JSON o no trae una probabilidad
usable, el carril es **`humano`** y sale `3`. Un clasificador caído **nunca** produce un
`auto`: fallar abierto en un gate de riesgo es exactamente el error que este repo combatió
en la cobertura y en el verificador.

## El ratchet no se autoedita

`route` **lee** `docs/lanes.md` y devuelve el escalón registrado para la categoría. **No lo
escribe.** La razón es `FACTORY.md` §6.1: promover o degradar exige evidencia acumulada
(`check --full` verde, verificador conforme, 0 escapes, superficie operada sobre el umbral),
y esa decisión tiene historial auditable. Un script que se autoasciende borra la auditoría.

Si querés que una categoría figure, editá el tablero de `docs/lanes.md` con la evidencia. El
ruteo entonces la usa.

## Prueba del propio ruteo

`scripts/route.test` prueba 11 casos con el backend `exec`, sin modelo, sin red y sin tokens:

riesgo alto → humano; riesgo bajo en categoría `auto` → auto; en `muestreo` → muestreo;
categoría sin historial → humano; umbral configurable; `--fail-on-humano`; backend roto y
backend inexistente → humano + exit 3; entrada vacía; `--dry-run` sin llamar al backend; y
que el payload respete el wire (`state` + `questions`).

Un ruteo que nunca falla no enruta. Si tocás `route.py`, corré `./scripts/route.test`.

## Variables

| Variable | Default | Para qué |
| --- | --- | --- |
| `ROUTE_BACKEND` | `laya` | `laya`, `jev` o `exec` |
| `ROUTE_THRESHOLD` | `0.6` | umbral de riesgo para escalar a humano |
| `ROUTE_MODEL` | `multilingual` | checkpoint de Laya (`multilingual` o `english`) |
| `ROUTE_MAX_CHARS` | `6000` | recorte explícito del diff |
| `ROUTE_LANES` | `docs/lanes.md` | registro de carriles (solo lectura) |
| `LAYA_URL` | vacío | base de un `laya-serve` (evita importar `laya`) |
| `ROUTE_EXEC` | vacío | comando del backend `exec` |
