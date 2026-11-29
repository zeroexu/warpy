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

- **CARD-0001** (panel de terminal con PTY real) implementada en
  `slice/CARD-0001-pty-pane` y en `qa`. La ronda 1 de verificación independiente la rechazó
  por D1/D2/D3 (tests que no pineaban el producto); ya corregidos y con las mutaciones
  muriendo. Falta la re-verificación (ronda 2).

## Próximo paso

- Re-verificación independiente de CARD-0001 contra los criterios (checkout limpio, `--full`,
  operar la app y re-ejecutar las tres mutaciones), no contra el razonamiento del autor.
  Esqueleto y comandos listos en `docs/review-packet.md` § «Ronda 2».
- Si pasa: merge a `develop` y `done`. Después, intake de CARD-0002 (pestañas múltiples).
- Deuda declarada: journey del binario nativo (Tauri WebDriver) queda para una slice de
  infraestructura de test.

## Definición de hecho

Una tarea está terminada cuando: `./scripts/check` verde, criterios de aceptación marcados,
evidencia linkeada y, si cambió una decisión estructural, ADR escrito.

Si algo no se puede verificar (p. ej. notificaciones del sistema en CI), se dice
explícitamente y se registra como deuda con dueño.

## Pendiente / fuera de alcance

- Journey del binario nativo (Tauri WebDriver) — deuda de infraestructura de test.
- Escenarios de memoria de 6 pestañas y salida grande (CARD-0002+).
- Cobertura Rust (`cargo llvm-cov`).
- Firma y empaquetado (`.deb`, AppImage) — fase de distribución.

## Línea base de memoria

- 2026-11-27, scaffold en dev (Vite + `target/debug/warpy`, sin PTY): **≈ 149 MB PSS** para el
  árbol app + WebKit. Entra en el presupuesto de 180 MB.
- 2026-11-27, CARD-0001 en release (`npx tauri build --no-bundle`), idle 30 s con una
  terminal: **162.5 MB PSS** (≤ 180). En dev la misma escena da 198.8 MB por Vite/HMR.
- Detalle y desglose: `docs/memory.md`.

## Entorno

- Linux (WebKitGTK 4.1, libsoup 3).
- Rust 1.99 y Node 24 en la máquina de desarrollo.
- `NODE_ENV=production` está seteado en el entorno: `npm i -D` omite devDependencies.
  Usar siempre `npm install --include=dev`.
- No hay daemon `notify-send` verificado todavía; las notificaciones se validan en CARD-0003.
