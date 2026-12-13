# CARD-0003a: Parser OSC 133 en el núcleo

> **Slice:** propuesta · **Aprobada:** no · **Rama:** —

## Hipótesis

Si el núcleo interpreta las marcas OSC 133 que emite la integración de shell, puede saber
dónde empieza y termina cada comando, y con qué exit code, **sin** que la UI parsee bytes.
Es la mitad sin interfaz de «bloques de comando»: si esta capa no es fiel, ningún bloque de
la UI puede serlo.

## Alcance

- Parser puro en `modules/terminal/domain/osc133.rs`: reconoce el output del shell y lo
  segmenta en prompt / línea de comando / salida / fin de comando.
- El prompt y el comando se reconocen por los marcadores A/B/C/D de OSC 133; el exit code
  viene del marcador D (o de la salida del proceso si D no llega).
- El parser **no** conoce a xterm ni a React: recibe bytes, emite eventos de dominio.
- El session manager reenvía los eventos del parser al observer con un evento nuevo
  (`terminal://block/<id>`), sin cambiar la salida cruda que ya va al terminal.
- Contract test con un shell real que tenga integración OSC 133 instalada.
- Si el shell del usuario no emite OSC 133, el parser no inventa bloques: la sesión sigue
  funcionando como hoy (degradación limpia).

## Fuera de alcance

- UI de bloques: tarjeta CARD-0003b.
- Embedding de la integración de shell para bash/zsh/fish (instalar el snippet en el rc del
  usuario): queda como deuda, con dueño, en una tarjeta de distribución.
- Copiar salida de un bloque, duración y agrupado visual: CARD-0003b.
- Detección de atención (OSC 133 D como señal de `done`): la consume CARD-0004a.

## Criterios de aceptación

Cada criterio declara nivel y oráculo (`SLICING.md` §3, `JOURNEYS.md` §1–§2).

- [ ] AC-1 (nivel: unit · oráculo: invariante) Dada una secuencia OSC 133 con A/B/C/D, el
      parser produce exactamente un bloque con el comando, la salida y el exit code; dos
      comandos consecutivos producen dos bloques en orden.
- [ ] AC-2 (nivel: unit · oráculo: invariante) Sin marcadores OSC 133, el parser no emite
      bloques y reenvía todo el texto como salida libre (degradación limpia, sin pérdida).
- [ ] AC-3 (nivel: unit · oráculo: invariante) Un exit code distinto de 0 en D marca el
      bloque como fallido; un exit code ausente no lo marca como fallido ni como correcto.
- [ ] AC-4 (nivel: contract · oráculo: estado) Con un shell real que emite OSC 133, correr
      `echo hola` y luego `false` produce dos eventos `terminal://block` con exit 0 y nonzero.

## Journeys

- Ninguno: esta slice no tiene superficie operable. Los criterios son `unit` y `contract`.
  La UI de bloques llega en CARD-0003b y ahí sí hay journey.
- Deuda declarada: la integración de shell que hace que un bash/zsh real emita OSC 133 no se
  instala en esta slice; el contract test usa un shell guionizado que la emite.

## Incógnitas

- Qué tan estable es la gramática OSC 133 entre bash, zsh y fish (`semantic prompt`). Se
  resuelve escribiendo el parser contra la especificación y un contract test por shell que
  el equipo decida soportar primero.
- Si un comando produce salida después de D (prompt asíncrono), cómo atribuirla. Se decide
  con el contract test, no antes.

## Riesgo

- **Bajo.** Dominio puro, sin red ni procesos nuevos. El riesgo es de **fidelidad**: un
  parser laxo puede atribuir salida al bloque equivocado. Mitigación: contract test con shell
  real y el AC-2 de degradación sin OSC.

## Evidencia

<poblada por la verificación.>

## Estado

- **Hecho:** —
- **Falta:** todo.
- **Próximo paso:** esperar aprobación de los criterios (`todo`).
- **Archivos previstos:** `src-tauri/src/modules/terminal/domain/{osc133.rs,entities.rs}`,
  `src-tauri/src/modules/terminal/application/session_manager.rs`,
  `src-tauri/src/apps/{events.rs,commands.rs}`, `src-tauri/tests/`.
- **Preguntas abiertas:** qué shells soportar primero.

## Estimación

M
