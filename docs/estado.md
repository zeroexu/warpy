# Estado y continuidad

> Documento para retomar el proyecto en una sesión nueva, por una persona o por un agente.
> No repite el README: dice dónde está todo y cómo volver a ponerse en marcha.
> Si el proyecto usa el tablero, esta información también vive en el `## Estado` de la tarjeta.

## Cómo retomar

1. Leer, en este orden:
   - `ARCHITECTURE.md` (qué es el sistema y qué no se negocia)
   - `CONVENTIONS/tauri.md` (cómo se organiza el código)
   - `FACTORY.md` (cómo circula el trabajo)
2. `git log --oneline` para ver el último punto de partida.
3. Verificar que todo está sano:

   ```bash
   ./scripts/check
   ```

4. Leer la tarjeta o slice en curso y su `## Estado`.
5. Continuar desde el "Próximo paso".

## En curso

- <slice / rama / tarjeta>
- <qué se estaba haciendo>

## Próximo paso

- <la siguiente acción concreta>

## Definición de hecho

Una tarea está terminada cuando: `<check>` verde, criterios de aceptación marcados,
evidencia linkeada y, si cambió una decisión estructural, ADR escrito.

Si algo no se puede verificar (p. ej. llamadas de red), se dice explícitamente.

## Pendiente / fuera de alcance

- <...>
- <...>

## Entorno

- <requisitos, variables, servicios, datos locales>
- <gotchas conocidos de la máquina>
