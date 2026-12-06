# Presupuesto y medición de memoria

> `ADR/0002` fija los límites; este documento fija cómo se miden para que el resultado sea
> reproducible y no una impresión de `htop`.

## Por qué PSS y no RSS

Sumar `RSS` de varios procesos cuenta varias veces las mismas páginas compartidas (WebKit,
glibc, fuentes, bibliotecas). En una app con procesos hijos eso infla el número y hace
comparaciones inválidas. La métrica del presupuesto es **PSS** (proportional set size): cada
página compartida se reparte entre los procesos que la mapean.

Medición del scaffold (2026-11-27, dev, sin PTY): **≈ 149 MB PSS**; el mismo árbol daba
≈ 394 MB sumando RSS. La diferencia es casi toda memoria compartida.

## Mediciones registradas

| Fecha | Build | Escenario | PSS |
| --- | --- | --- | --- |
| 2026-11-27 | dev, Vite | scaffold idle, sin PTY | ≈ 149 MB |
| 2026-11-27 | dev, Vite | CARD-0001: idle, 1 terminal (bash) | 198.8 MB |
| 2026-11-27 | release (`npx tauri build --no-bundle`) | CARD-0001: idle, 1 terminal (bash) | **162.5 MB** |
| 2026-11-29 | release, compositing **ON** (heredado del entorno) | CARD-0001: idle, 1 terminal | 181–199 MB (no cumple) |
| 2026-11-29 | release, compositing **OFF** fijado por el binario | CARD-0001: idle, 1 terminal | **159.0 MB** |
| 2026-12-05 | release, compositing **OFF** (`ADR-0003`) | CARD-0002 r3: idle, 1 terminal | **156.4 / 156.2 / 156.2 MB** |
| 2026-12-05 | release, compositing **OFF** (`ADR-0003`) | CARD-0002 r3: 6 terminales, scrollback lleno (2.100 líneas) | **242.3 / 242.4 / 242.4 MB**; marginal **≈ 17.2 MB/terminal** |
| 2026-12-06 | release, compositing **OFF** (`ADR-0003`) | CARD-0002 r5 (PaneLayer): idle, 1 terminal | **155.0 / 155.0 / 155.0 MB** |
| 2026-12-06 | release, compositing **OFF** (`ADR-0003`) | CARD-0002 r5 (PaneLayer): 6 terminales, scrollback lleno (2.100 líneas) | **234.7 / 234.2 / 234.2 MB**; marginal **≈ 15.8 MB/terminal** |

**Modo de compositing (su medición es obligatoria).** Desde `ADR/0003`, el binario de release en
Linux fija `WEBKIT_DISABLE_COMPOSITING_MODE=1`. Antes de eso el PSS dependía del entorno: con
compositing activo el árbol daba ~181 MB en `:0` y ~199 MB en `Xephyr` (por encima del
presupuesto); con compositing desactivado, ~156–157 MB. Medido con el binario de `ADR-0003`
y entorno limpio (`env -u WEBKIT_DISABLE_COMPOSITING_MODE`): **159.4 / 159.0 / 159.0 →
mediana 159.0 MB**, dentro de 180. Registrar siempre el modo.

La diferencia dev/release (~36 MB) es Vite, HMR y devtools del webview; no es una regresión
del producto. **El presupuesto de `ADR/0002` se evalúa en release.** Desglose release
(compositing off): `warpy` ~52 · `WebKitWebProcess` ~82 · `WebKitNetworkProcess` 16.7 ·
`bash` 6.4 MB.

Falta medir el escenario de salida grande, que depende de CARD-0003+.

Medición de CARD-0002 (ronda 3, 2026-12-05): tras reparar D2 cada pestaña tiene **su propia
sesión** (verificado por los 6 procesos `bash` de los 6 paneles). Con 6 terminales y scrollback
lleno el árbol da **242.4 MB** PSS (mediana de 3), y el costo marginal por terminal es **≈ 17.2
MB**, dentro de ≤ 30 MB. La medición de 2026-11-29 (188 MB) se tomó sobre el producto roto —seis
«pestañas» eran una sola sesión— y no aplica; esta la reemplaza.

Re-medición con el render de panes de la ronda 5 (`ADR/0005`, lista estable por geometría):
**1 terminal 155.0 MB**, **6 terminales 234.2 MB**, **marginal ≈ 15.8 MB** (6 procesos `bash`
reales). El DOM adicional por pane no subió el PSS; el compositing off sigue fijado por el
binario. «Salida grande» sigue pendiente.

## Escenarios

1. **idle**: app abierta, una terminal, prompt sin salida, 30 s de reposo.
2. **6 tabs**: seis terminales, cada una con el scrollback lleno (2.000 líneas de texto).
3. **salida grande**: una terminal recibe 10 MB de salida con `yes | head -c 10000000`.

## Procedimiento

```sh
# 1. Arrancar la app
npm run tauri:dev          # o target/release/warpy para medir release

# 2. Medir PSS del árbol de procesos
python3 - <<'PY'
from pathlib import Path

def pss_kb(pid):
    try:
        for line in Path(f"/proc/{pid}/smaps_rollup").read_text().splitlines():
            if line.startswith("Pss:"):
                return int(line.split()[1])
    except (FileNotFoundError, ProcessLookupError):
        return 0
    return 0

def cmdline(pid):
    try:
        return Path(f"/proc/{pid}/cmdline").read_bytes().replace(b"\0", b" ").decode(errors="replace").strip()
    except FileNotFoundError:
        return "?"

def children(pid):
    try:
        return [int(x) for x in Path(f"/proc/{pid}/task/{pid}/children").read_text().split()]
    except (FileNotFoundError, ProcessLookupError):
        return []

roots = [
    int(d.name)
    for d in Path("/proc").iterdir()
    if d.name.isdigit() and "target/debug/warpy" in cmdline(int(d.name))
]

total = 0
seen = set()

def walk(pid, depth=0):
    global total
    if pid in seen:
        return
    seen.add(pid)
    kb = pss_kb(pid)
    total += kb
    print(f"{'  ' * depth}{pid:>7} {kb / 1024:8.1f} MB PSS  {cmdline(pid)[:80]}")
    for child in children(pid):
        walk(child, depth + 1)

for root in roots:
    walk(root)
print(f"\nPSS total del árbol: {total / 1024:.1f} MB")
PY
```

Para release, reemplazar `target/debug/warpy` por `target/release/warpy`. Repetir tres veces
por escenario y registrar la mediana.

## Reglas

- La comparación es contra el presupuesto de `ADR/0002`, no contra la corrida anterior.
- Una regresión > 20 % abre un issue y bloquea el release.
- Si un escenario no se puede medir (p. ej. WebKit no expone un proceso separado en una
  distro), se documenta la limitación y se mide el total del grupo de procesos.
- El arnés se automatiza en CI cuando exista un runner con display; mientras tanto es manual
  y obligatorio antes de cada release.
