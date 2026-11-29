# ADR-0003: Desactivar el compositing de la webview en release en Linux

- **Estado:** aceptado
- **Fecha:** 2026-11-29
- **Decisores:** humano (dueño del producto)
- **Reemplaza a:** —

## Contexto

`ADR/0002` fija el presupuesto de memoria en **≤ 180 MB PSS** para la app idle con una
terminal, medido en release con el arnés de `docs/memory.md`.

La re-verificación de CARD-0001 (2026-11-29, tip `564936c`) midió el mismo binario release bajo
cuatro condiciones (display × compositing):

| Display | Compositing ON | Compositing OFF |
| --- | --- | --- |
| `:0` (Xorg real) | ~181 MB | ~157 MB |
| `Xephyr :99` | ~199 MB | ~156 MB |

Con el compositing activo el árbol **supera el presupuesto**; con compositing desactivado entra
con holgura. El delta (~25–40 MB) está íntegramente en `WebKitWebProcess`, no en el núcleo
Rust. El número también depende del display: bajo Xorg con LLVMpipe el compositing cuesta más
que en un escritorio con compositor propio.

No lo explica la versión de WebKitGTK: `2.52.6` se instaló el 2026-10-18, antes de las
mediciones de 162.5 MB (27/11) y 169.1 MB (28/11). La diferencia entre esos valores y los
181 MB de la re-verificación es el renderer/compositing efectivo del entorno al medir.

La app no fijaba el modo: heredaba el default del entorno, así que el cumplimiento del
presupuesto dependía de una variable fuera del producto. Eso hace el gate no reproducible.

## Decisión

La app desactiva el compositing de la webview **en builds de release sobre Linux**, seteando
`WEBKIT_DISABLE_COMPOSITING_MODE=1` antes de inicializar la webview.

- Se aplica solo a `target_os = "linux"` y solo cuando **no** es `debug_assertions`.
- El valor lo fija el binario, no el entorno: la medición de release es reproducible.
- En dev se deja el default (HMR y devtools no representan el consumo de release).

## Consecuencias

- **Positivas:** el PSS release queda en ~156–158 MB y cumple `ADR/0002` en cualquier display;
  la medición deja de depender del compositor del escritorio; el gate de memoria es
  reproducible.
- **Negativas:** se pierde el scroll/compositing acelerado del webview en release: el
  scroll suave y las animaciones pueden verse menos fluidos y sube algo el uso de CPU al
  repintar. Si en una slice futura se necesita compositing (p. ej. animaciones o video),
  este ADR debe revisarse.
- **Neutras:** no cambia el núcleo Rust, el PTY ni el contrato IPC; solo el proceso de la
  webview en Linux release. macOS y Windows no se tocan.

## Alternativas consideradas

| Alternativa | Por qué no |
| --- | --- |
| Subir el presupuesto a 200 MB | La restricción de RAM es el diferenciador del producto (`ADR/0001`); subirla para acomodar al webview invierte la prioridad. |
| Reducir por producto (scrollback, DOM, xterm) | El excedente es del compositor del webview, no del contenido renderizado; recortar el producto no atacaríá la causa. |
| Medir siempre con la variable de entorno externa | Deja el cumplimiento del presupuesto a cargo del operador, no del binario: gate no reproducible. |
| Dejar el default y declarar la deuda | El presupuesto de `ADR/0002` es un invariante verificado; declararlo incumplido sin fecha de arreglo lo convierte en sugerencia. |

## Verificación

- Manual y obligatoria antes de release: `docs/memory.md`, release idle 30 s, una terminal →
  mediana ≤ 180 MB, registrando el modo de compositing.
- `./scripts/check` no puede medir PSS (no hay runner con display); la verificación de memoria
  queda manual hasta que exista uno, como ya declara `docs/memory.md`.
- El cambio se limita a `src-tauri/src/main.rs`; una inspección lo cubre.

## Referencias

- `ADR/0002-local-first-memory-budget.md` (presupuesto)
- `docs/memory.md` (arnés)
- `docs/review-packet.md` § «Ronda 2» (experimento 2×2)
