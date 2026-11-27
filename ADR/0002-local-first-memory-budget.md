# ADR-0002: Local-first, sin telemetría en v1 y presupuesto de memoria verificable

- **Estado:** aceptado
- **Fecha:** 2026-11-27
- **Decisores:** humano (dueño del producto)
- **Reemplaza a:** —

## Contexto

Warp exige cuenta, manda datos a su backend y su consumo de memoria es motivo de reclamo
recurrente. Nuestro producto se define, en parte, por lo contrario. Eso no puede quedar como
una intención: tiene que ser una restricción arquitectónica con verificación.

## Decisión

### 1. Local-first y sin telemetría en v1

- La app funciona completa sin red y sin cuenta.
- **No** hay analytics, crash reporting, session replay, A/B testing ni identificación de
  usuario.
- **No** hay llamadas de red en el camino crítico ni en background.
- La única red posible en v1 es la que el usuario provoque ejecutando un comando en su shell.
- Cualquier función futura que necesite red (p. ej. actualizaciones) es **opt-in**, con
  consentimiento explícito y otro ADR.

No es un dogma. Si en el futuro una telemetría **propia** responde una pregunta que cambia
una decisión, puede incorporarse. Requisitos: sin terceros, opt-in, fuera del camino crítico
y con un ADR que explique qué decisión mejora. En v1 no hay ninguna.

### 2. Presupuesto de memoria

| Escenario | Presupuesto | Cómo se mide |
| --- | --- | --- |
| App idle, 1 terminal, sin salida | **≤ 180 MB PSS** | `docs/memory.md` |
| 6 terminales con scrollback lleno | **≤ 400 MB PSS** | mismo arnés |
| Costo marginal por terminal | **≤ 30 MB PSS** | diferencia 6 vs 1 |
| Buffer de salida en vuelo por sesión | **≤ 2 MiB** | test de sesión |
| Scrollback por terminal | **2.000 líneas** (configurable 100–10.000) | config |
| Sesiones simultáneas | **12** por defecto, configurable | session manager |
| Latencia de aviso de atención | **≤ 1 s** desde la señal | test |

La métrica es **PSS** (proportional set size), no RSS: sumar RSS de varios procesos cuenta
varias veces las páginas compartidas (WebKit, glibc, fuentes) e infla el resultado. El arnés
de `docs/memory.md` suma `Pss` de `/proc/<pid>/smaps_rollup`. Línea base medida el 2026-11-27:
**≈ 149 MB PSS** en dev con una terminal y la ventana vacía.

Palancas obligatorias:

- Una sola webview; nunca una por pestaña.
- Renderizar solo lo visible; pausar el renderer de paneles ocultos.
- **Flow control**: si la UI acumula backlog, se pausa la lectura del PTY y se reanuda con
  ack. Nunca se deja crecer un buffer sin límite.
- Ring buffer acotado por sesión para replay y reinicio de renderer.
- **No** Monaco, **no** indexador de proyecto en background, **no** watchers recursivos
  masivos.
- Liberar sesiones y buffers al cerrar.

### 3. Presupuesto como gate

- La medición es reproducible (`docs/memory.md`) y se corre al menos en cada release.
- Una regresión > 20 % sobre el presupuesto abre un issue y bloquea el release.
- El presupuesto puede cambiar solo con un ADR que explique el costo y el beneficio.

## Consecuencias

- **Positivas:** privacidad demostrable; memoria predecible; menos superficie de ataque; la
  app arranca y funciona offline.
- **Negativas:** no hay diagnóstico remoto automático; las actualizaciones no pueden ser
  silenciosas; el diseño debe pelear cada byte de buffer.
- **Neutras:** el rendimiento se mide localmente y se reporta en la evidencia de cada slice.

## Verificación

- `docs/memory.md`: procedimiento con `ps`/`/proc` y escenarios fijos.
- Test de flow control y de límites en el dominio Rust.
- Revisión de dependencias: ninguna librería de red/analytics en el árbol sin ADR.
- `grep` de red en CI como recordatorio; la verificación real es la revisión de dependencias.

## Referencias

- `ADR/0001-stack.md`
- `ARCHITECTURE.md` §8
- `docs/memory.md`
