# Paquete de revisión — CARD-0001

> Verificación independiente sobre `slice/CARD-0001-pty-pane` (PR #1 → `develop`).
> Checkout limpio en `52e83a0`, sin archivos sucios.

## Intención

CARD-0001: panel de terminal con PTY real, ring buffer de 2 MiB por sesión, flow control,
límite de 12 sesiones y medición de memoria. Tarjeta:
`docs/cards/CARD-0001-terminal-pane.md`.

## Cambio

- Ramas / PR: `slice/CARD-0001-pty-pane` → `develop`, PR #1 (`MERGEABLE`, `CLEAN`).
- Diff stat: 42 archivos, +1879 / −39 (`develop...slice`).
- Commits: `08bf4f6` (implementación) + `dc94428`, `5afb472`, `52e83a0` (soporte/evidencia).
- Módulos tocados: núcleo Rust `terminal` (domain/application/infrastructure), `apps/*`,
  UI `src/features/terminal/**`, `src/shared/ipc/**`, journeys y `scripts/check`.
- Fronteras o invariantes afectados: borde IPC Rust↔UI; límites de memoria (ring 2 MiB,
  scrollback 2000 líneas, 12 sesiones); reglas de dependencia.

## Verificación

- `check --full`: **verde** (exit 0) en checkout limpio, sha `52e83a0`.
- Tests: **20 pasan, 0 fallan** — 6 TS (Vitest), 11 Rust unit, 2 arquitectura
  (`dependency_rules`), 1 contract PTY (`spawn_echo_hola_and_exit_zero`).
- Cobertura TS (`coverage-summary.json`): líneas 95 %, statements 91.66 %, funciones 100 %,
  ramas 83.33 %. Alcance: solo `scrollback.ts` y `memory.ts`; no es cobertura global del repo.
- Mutation: **3/3 sobreviven** (ver Defectos). Herramienta: mutación manual.
- Journeys: 1 pasa / 0 fallan (`AC-4`, adaptador IPC falso).
- CI: `check` pass 2m22s · `journeys` pass 2m42s (no skipped).
- AC-5 (PSS release, idle 30 s, una terminal, `npx tauri build --no-bundle`):
  **169.1 / 168.4 / 170.1 MB → mediana 169.1 MB ≤ 180**. Desglose típico: warpy 49–50,
  WebKitWebProcess 98–100, WebKitNetworkProcess 13.8–14.2, bash 6.3.

## Operación del producto

- Se corrió `check --full`, que ejecuta el journey `AC-4` contra la webview con `VITE_IPC=fake`.
- Se operó la app **release** para AC-5: tres lanzamientos, 30 s idle cada uno, una terminal
  abierta, sin interacción durante la espera. Medición con el arnés de `docs/memory.md`.
- **No** se operó a mano el camino de AC-4 (tipear `echo hola`, foco, resize) en la app real;
  el journey fake y el contract PTY cubren partes distintas y eso queda declarado abajo.

## Riesgo

- **Bajo** para el código (cambio reversible). **Alto** para la confianza: tres criterios
  declaran verificación que sus tests no sostienen (ver Defectos).

## Desvíos de la slice

- Ninguno de alcance.

## Lo que NO está cubierto

- Journey del binario nativo (Tauri WebDriver): deuda declarada en `docs/estado.md`.
- Cobertura Rust (`cargo llvm-cov`) y mutation testing automatizado en el gate.
- AC-4 verificado con IPC falso; el PTY real solo lo cubre AC-1 (contract test), no la UI.

## Bloqueos de permisos

- Ninguno.

## Defectos

Criterio de calidad (`QUALITY.md` §0): un mutante que sobrevive es un agujero real. Se
mutaron tres comportamientos del producto; los tres tests correspondientes siguieron verdes.

### D1 — AC-2: el ring configurado no está pineado

- Archivo: `src-tauri/src/modules/terminal/domain/flow_control.rs:167-183` (test con
  `const CAP: usize = 2 * 1024 * 1024` local) y
  `src-tauri/src/modules/terminal/domain/entities.rs:11` (`OUTPUT_RING_BYTES`).
- Repro:

  ```sh
  sed -i 's/OUTPUT_RING_BYTES: usize = 2 \* 1024 \* 1024;/OUTPUT_RING_BYTES: usize = 1024 * 1024;/' \
    src-tauri/src/modules/terminal/domain/entities.rs
  cargo test --manifest-path src-tauri/Cargo.toml flow_control
  ```

- Esperado: rojo (el producto quedó con ring de 1 MiB).
- Obtenido: `5 passed` (verde). Ningún test lee `OUTPUT_RING_BYTES`; el test usa su propia
  constante y no hay nexo con `session_manager.rs:51`, que es quien configura el producto.

### D2 — AC-3: el límite de 12 sesiones no está pineado

- Archivo: `src-tauri/src/modules/terminal/application/session_manager.rs:198-205`.
- Repro:

  ```sh
  sed -i 's/MAX_SESSIONS: usize = 12;/MAX_SESSIONS: usize = 13;/' \
    src-tauri/src/modules/terminal/domain/entities.rs
  cargo test --manifest-path src-tauri/Cargo.toml rejects_session_13_with_too_many_sessions
  ```

- Esperado: rojo (ahora acepta 13 sesiones).
- Obtenido: `1 passed` (verde). El test hace `for _ in 0..MAX_SESSIONS` y asserta
  `max: MAX_SESSIONS`: toda la aserción escala con la misma constante mutada.

### D3 — AC-4: el journey no distingue la salida del eco tipeado

- Archivo: `tests/journeys/terminal-pane.spec.ts:19-20` (`toContainText("\nhola")`) y el fake
  en `src/shared/ipc/terminal.ts:175`.
- Repro:

  ```sh
  sed -i '175s/.*/      this.emit("mutado\\r\\n");/' src/shared/ipc/terminal.ts
  CI=1 npx playwright test
  ```

- Esperado: rojo (el fake ya no devuelve `hola` como salida del comando).
- Obtenido: `1 passed` (verde). Instrumentado, el mirror renderiza
  `"warpy$ echo hola\nmutado\nwarpy$ "`, que **no** contiene el literal `\nhola`.
  `toContainText` normaliza whitespace (colapsa `\n`), así que termina matcheando el `hola`
  de la línea tipeada `echo hola`. El comentario del test («el eco no alcanza») no se cumple.
- Nota: las aserciones de foco y resize del mismo journey sí son reales (no se mutaron).

## Fix sugerido (para el worker; el verificador no edita código)

1. D2: en el test de AC-3 usar literales en vez de la constante — abrir exactamente `12` y
   esperar `TooManySessions { max: 12 }`. Así, con `MAX_SESSIONS = 13`, el 13.º spawn tiene
   éxito y `expect_err` falla.
2. D1: en el test del ring, importar `OUTPUT_RING_BYTES` y afirmar
   `assert_eq!(OUTPUT_RING_BYTES, 2 * 1024 * 1024)`, usando esa capacidad en
   `RingBuffer::new` y en los asserts (`len`, `capacity`, snapshot). Con 1 MiB, el assert
   falla.
3. D3: reemplazar `toContainText("\nhola")` por texto crudo con reintento, p. ej.
   `await expect.poll(async () => (await ui.output.textContent()) ?? "").toContain("\nhola\n");`
   El texto correcto es `"warpy$ echo hola\nhola\nwarpy$ "`; el mutado no contiene `\nhola\n`.
4. Volver a correr las tres mutaciones (deben morir) y `./scripts/check --full`.
5. No debilitar ninguna aserción ni subir `retries` (`AGENTS.md`, reglas duras).

## Decisión pedida

- [ ] Mergear (carril auto)
- [ ] Revisar <aspecto concreto> (carril muestreo)
- [x] **Rechazar por D1/D2/D3** (volver a `wip` con esta nota): AC-2, AC-3 y AC-4 no tienen
      oráculo que detecte un cambio del producto. AC-1 y AC-5 se sostienen.
- [ ] Aprobar release / operación irreversible

---

# Ronda 2 — re-verificación

> **Esqueleto.** Completá solo lo marcado con `⟨…⟩`. No borres la ronda 1: es historial.
> Regla: quien implementó no verifica; esta ronda la corre otro contexto (humano u otro
> agente) sobre un checkout limpio.

## Retomar rápido

```bash
git fetch origin
git switch -C verify-c1-r2 origin/slice/CARD-0001-pty-pane
git status --porcelain          # debe salir vacío
npm ci --include=dev
npx playwright install chromium
./scripts/check --full          # esperado: check: OK (full)
```

Si retomás días después: el tip puede haber cambiado; anotá el sha que verificás.
Tarjeta: `docs/cards/CARD-0001-terminal-pane.md` · Estado: `docs/estado.md`.

## Entrada

- Tip verificado: `⟨sha⟩` · Fecha: ⟨AAAA-MM-DD⟩ · Verificador: ⟨nombre/contexto⟩
- `git status --porcelain` vacío: ⟨sí/no⟩

## Gates

| Gate | Comando | Resultado |
| --- | --- | --- |
| rápido | `./scripts/check` | ⟨OK / falla⟩ |
| completo | `./scripts/check --full` | ⟨OK / falla⟩ |
| CI del PR | `gh pr checks 1` | ⟨check / journeys⟩ |

## Mutaciones (las tres deben quedar ROJAS)

```bash
# D1 — ring del producto
sed -i 's/OUTPUT_RING_BYTES: usize = 2 \* 1024 \* 1024;/OUTPUT_RING_BYTES: usize = 1024 * 1024;/' \
  src-tauri/src/modules/terminal/domain/entities.rs
cargo test --manifest-path src-tauri/Cargo.toml --lib ring_buffer_never_exceeds   # rojo esperado
git restore src-tauri/src/modules/terminal/domain/entities.rs

# D2 — límite de sesiones
sed -i 's/MAX_SESSIONS: usize = 12;/MAX_SESSIONS: usize = 13;/' \
  src-tauri/src/modules/terminal/domain/entities.rs
cargo test --manifest-path src-tauri/Cargo.toml --lib rejects_session_13          # rojo esperado
git restore src-tauri/src/modules/terminal/domain/entities.rs

# D3 — salida del fake (si cambió el archivo, ubicá la línea con:
#   grep -n 'command.slice("echo "' src/shared/ipc/terminal.ts)
sed -i '175s/.*/      this.emit("mutado\\r\\n");/' src/shared/ipc/terminal.ts
npx playwright test                                                              # rojo esperado
git restore src/shared/ipc/terminal.ts
```

| Mutación | Esperado | Obtenido |
| --- | --- | --- |
| D1 | rojo | ⟨…⟩ |
| D2 | rojo | ⟨…⟩ |
| D3 | rojo + bundle | ⟨…⟩ |

## Operación manual (AC-4)

- [ ] `echo hola` muestra `hola` como **línea de salida** (no solo el texto tipeado).
- [ ] Clic en el panel y tipear de nuevo: foco en el terminal.
- [ ] Tab al separador + ↑/↓ cambia la altura; resize de ventana reacomoda xterm.
- [ ] `exit` → “Terminado”; `bash -c 'kill -9 $$'` → “Error”.
- Exploratoria (salida de 10 MB, unicode, ANSI, viewport 320 px, idioma):
  ⟨qué probé y qué pasó⟩
- Hallazgos: ⟨ninguno / defecto con repro⟩

## AC-5 (PSS)

- Build: ⟨release (`npx tauri build --no-bundle`) / dev — el presupuesto es release⟩
- Mediciones (3): ⟨x / y / z MB⟩ → mediana ⟨MB⟩ ≤ 180: ⟨sí/no⟩
- Desglose: ⟨warpy / WebKitWebProcess / WebKitNetworkProcess / bash⟩

## Cobertura, alcance y arquitectura

- Diff cubierto sobre umbral / global no bajó: ⟨…⟩
- Cambios fuera de alcance: ⟨ninguno / …⟩
- Reglas de dependencia y borde IPC: ⟨OK / hallazgo⟩

## Bloqueos de permisos

- ⟨ninguno / …⟩

## Decisión

- [ ] Mergear (carril auto)
- [ ] Revisar ⟨aspecto concreto⟩ (carril muestreo)
- [ ] Rechazar por ⟨D…⟩ — volver a `wip` con repro y el journey que lo habría atrapado
- [ ] Aprobar release / operación irreversible

Firma: ⟨verificador⟩ · ⟨fecha⟩ · tip `⟨sha⟩`

