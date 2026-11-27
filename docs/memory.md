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

La diferencia dev/release (~36 MB) es Vite, HMR y devtools del webview; no es una regresión
del producto. **El presupuesto de `ADR/0002` se evalúa en release.** Desglose release:
`warpy` 47.5 · `WebKitWebProcess` 90.2 · `WebKitNetworkProcess` 12.3 · `bash` 6.7 · wrapper
0.2 MB.

Falta medir los escenarios de 6 pestañas y salida grande, que dependen de CARD-0002+.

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
