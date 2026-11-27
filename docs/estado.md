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

- Nada implementado todavía. Scaffold de la fábrica + arquitectura + ADRs + roadmap.

## Próximo paso

- Aprobar `docs/cards/CARD-0001-terminal-pane.md` (cambiar `Aprobada: no` por `sí`).
- Implementar CARD-0001 en una rama `slice/CARD-0001-pty-pane` derivada de `develop`.
- Medir PSS en el primer build con el arnés de `docs/memory.md` y registrar la línea base.

## Definición de hecho

Una tarea está terminada cuando: `./scripts/check` verde, criterios de aceptación marcados,
evidencia linkeada y, si cambió una decisión estructural, ADR escrito.

Si algo no se puede verificar (p. ej. notificaciones del sistema en CI), se dice
explícitamente y se registra como deuda con dueño.

## Pendiente / fuera de alcance

- Primer journey real (llega con CARD-0001/0002).
- Arnés de medición de memoria (`docs/memory.md`).
- Cobertura Rust (`cargo llvm-cov`).
- Firma y empaquetado (`.deb`, AppImage) — fase de distribución.

## Línea base de memoria

- 2026-11-27, scaffold en dev (Vite + `target/debug/warpy`, sin PTY): **≈ 149 MB PSS** para el
  árbol app + WebKit. Entra en el presupuesto de 180 MB.
- Medición: `docs/memory.md`. Falta la misma medición con el PTY real (CARD-0001) y en release.

## Entorno

- Linux (WebKitGTK 4.1, libsoup 3).
- Rust 1.99 y Node 24 en la máquina de desarrollo.
- `NODE_ENV=production` está seteado en el entorno: `npm i -D` omite devDependencies.
  Usar siempre `npm install --include=dev`.
- No hay daemon `notify-send` verificado todavía; las notificaciones se validan en CARD-0003.
