# CARD-0003a: Parser OSC 133 en el núcleo

> **Slice:** done · **Aprobada:** sí · **Rama:** `slice/CARD-0003a-osc133-parser`
> (mergeada a `develop` el 2026-12-15)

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

## Modelo

- Contextos: `terminal`.
- Reusa: `TerminalService`/`ServiceSink`, `OutputSink`, `SessionObserver`, `PortablePtySpawner`.
- Flujo: bytes del PTY → `ServiceSink::output` → `Osc133Parser::push` → `Osc133Event`
  (`Block`/`FreeOutput`) → `SessionObserver::block` → evento Tauri `terminal://block/<id>`.
- API: evento `terminal://block/<id>` con `{ sessionId, command, output, exitCode, status,
  truncated }`; `status` ∈ `succeeded | failed | unknown`.
- Navegación: no aplica (sin superficie operable en esta slice).

### Boceto

```mermaid
flowchart LR
  pty[PTY bytes] --> sink[ServiceSink.output]
  sink --> parser[Osc133Parser]
  parser -->|Block| observer[SessionObserver.block]
  observer --> event["terminal://block/<id>"]
```

## Criterios de aceptación

Cada criterio declara nivel y oráculo (`SLICING.md` §3, `JOURNEYS.md` §1–§2).

- [x] AC-1 (nivel: unit · oráculo: invariante) Dada una secuencia OSC 133 con A/B/C/D, el
      parser produce exactamente un bloque con el comando, la salida y el exit code; dos
      comandos consecutivos producen dos bloques en orden.
- [x] AC-2 (nivel: unit · oráculo: invariante) Sin marcadores OSC 133, el parser no emite
      bloques y reenvía todo el texto como salida libre (degradación limpia, sin pérdida).
- [x] AC-3 (nivel: unit · oráculo: invariante) Un exit code distinto de 0 en D marca el
      bloque como fallido; un exit code ausente no lo marca como fallido ni como correcto.
- [x] AC-4 (nivel: contract · oráculo: estado) Con un shell real que emite OSC 133, correr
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

- **AC-1/AC-2/AC-3 (unit):** `src-tauri/src/modules/terminal/domain/osc133.rs` → 6 tests
  (`osc133_ac1…`, `osc133_ac2…`, `osc133_ac3…`, marcador partido entre chunks y terminador
  ST, `finish_with` con exit del proceso, OSC ajenas pasan como texto).
- **AC-4 (contract):** `src-tauri/tests/osc133_contract.rs` con
  `tests/fixtures/osc133_shell.sh` (shell guionizado que emite A/B/C/D): `echo hola` → bloque
  con `exit_code = Some(0)` y salida `hola\r\n`; `false` → bloque con `Some(1)` y estado
  `failed`.
- **Mutaciones** (`artifacts/mutation/card-0003a-mutations.log`): D sin emitir bloque, texto
  libre descartado y exit ausente marcado como éxito → las tres dejan la suite roja.
- **`./scripts/check --full`** → verde (exit 0): 55 Vitest, **24 Rust** (20 unit + 2
  arquitectura + 1 contract PTY + 1 contract OSC 133), 14 journeys, cobertura 98.99 %,
  `operated=100.0`. Log: `artifacts/verify/card-0003a-check.log`.
- **Verificación ronda 1 (2026-12-15):** **rechazar**. `FreeOutput` decodificaba cada chunk
  por separado con `from_utf8_lossy`: un carácter UTF-8 partido entre chunks producía U+FFFD
  (el test de AC-2 solo cubría ASCII). Fix: decodificador streaming que retiene el sufijo
  incompleto (`take_utf8` + `free_carry`). Test nuevo que recorre **todos** los cortes de
  `hola ñandú ✓ 你好\n` y exige reconstrucción exacta. Además se agregó un test del borde
  Tauri (`terminal://block/<id>` + payload JSON) que la ronda 1 marcó como no verificado.
- **Verificación ronda 2 (2026-12-15):** **rechazar**. El tope de captura se aplicaba por
  campo: 40 KiB de comando + 40 KiB de salida sumaban 80 KiB con `truncated=false`. Fix:
  presupuesto compartido (`captured_bytes`) para comando + salida con tope total de 64 KiB y
  test que lo afirma.
- **Verificación ronda 3 (2026-12-15):** **`0` (mergear)** sobre `3b1894d`; AC-1..AC-4
  conformes. Un probe independiente operó `PTY real → parser → TerminalService →
  TauriSessionObserver` y capturó los dos eventos `terminal://block/1` (exit 0 y 1).
  Evidencia:
  `artifacts/verify/CARD-0003a-osc133-parser-3b1894d2588f4361ae909a97dad0316662a5f748.json`.
- **Límites:** captura por bloque acotada a 64 KiB **entre comando y salida** (`truncated`
  marca el recorte) para respetar `ARCHITECTURE.md` §8; la integración de shell que instala
  los marcadores en bash/zsh/fish queda como deuda de distribución (fuera de alcance).

## Estado

- **Hecho:** parser OSC 133 en `domain/osc133.rs`; `ServiceSink` lo alimenta y reenvía bloques;
  observador y evento `terminal://block/<id>`; contract con shell guionizado; mutaciones.
- **Falta:** nada; verificación `0` y merge squash a `develop` (2026-12-15).
- **Próximo paso:** intake de CARD-0003b (bloques de comando en la UI).
- **Archivos tocados:** `src-tauri/src/modules/terminal/domain/{osc133.rs,mod.rs,ports.rs}`,
  `src-tauri/src/modules/terminal/application/session_manager.rs`,
  `src-tauri/src/apps/events.rs`, `src-tauri/tests/{osc133_contract.rs,fixtures/osc133_shell.sh}`,
  `ARCHITECTURE.md`, `docs/estado.md`.
- **Preguntas abiertas:** qué shells soportar primero (bash/zsh/fish) cuando se distribuya el
  snippet de integración.

## Estimación

M
