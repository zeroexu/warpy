# Workflow — el ritmo de la fábrica

> Cheat sheet operativo. El detalle vive en `FACTORY.md`; esto es lo que se hace cada día.

## El ciclo

```text
hito
  → /hito <descripción>
    → tarjetas (Slice: propuesta · Aprobada: no)
      → [HUMANO] aprueba criterios (Aprobada: sí)
        → /next
          → rama slice/<CARD>-<slug>
            → implementación + ./scripts/check
              → journeys + ./scripts/check --full
                → exploratoria: intentar romper el flujo
                  → evidencia + bundle
                    → /verify <CARD> en sesión independiente
                      → paquete de revisión
                        → [HUMANO] merge o rechazo
                          → siguiente slice
```

## Tabla de momentos

| Cuándo | Escribís | Qué pasa |
| --- | --- | --- |
| Definís un hito | `/hito <descripción>` | crea slices y tarjetas; **no codea** |
| Revisás | leés las tarjetas | corregís criterios y alcance |
| Aprobás | `Aprobada: sí` en las MVP | habilitás el trabajo |
| A trabajar | `/next` | toma la primera aprobada, crea la rama, implementa, verifica y entrega en `qa` |
| Terminó | `/verify <CARD>` en sesión nueva | verificador independiente + paquete |
| Decidís | merge o rechazo con nota | la siguiente nace de `develop` |
| Cerrás | actualizar `## Estado` | el estado queda en el repo, no en la memoria |

## Verificar antes de entregar

Dos niveles, un comando:

```bash
./scripts/check          # ¿el código está bien?
./scripts/check --full   # ¿el producto funciona al operarlo?
```

- Si la slice toca una superficie que un usuario operaría, `--full` es **obligatorio** y hay
  un journey por criterio de UI (`JOURNEYS.md`).
- Si un journey falla, **leé el bundle** (`artifacts/journeys/`: trace, screenshot, consola,
  red) antes de tocar el test. El bundle dice qué pasó; el test solo dice que falló.
- Antes de entregar, **operá el flujo y tratá de romperlo**: doble submit, atrás, recarga a
  mitad de camino, viewport angosto, idioma cambiado, datos vacíos. Cada hallazgo deja un
  check nuevo o un defecto con repro.

## Los comandos

- `/bootstrap <nombre> tauri` — crea un proyecto nuevo con `templates/bootstrap.sh` de la
  fábrica: copia el núcleo y el perfil, resuelve placeholders y deja `develop` (global).
- `/hito <descripción>` — intake: descompone un hito en slices sin escribir código.
- `/next` — arranca la próxima slice con `Aprobada: sí`.
- `/verify <CARD>` — verificación independiente y paquete de revisión.

## Estado de una slice

Cada tarjeta lleva, debajo del título:

```text
> **Slice:** propuesta · **Aprobada:** no · **Rama:** —
```

- **Aprobar** es cambiar `Aprobada: no` por `sí`. Solo un humano lo hace.
- `/next` solo toma tarjetas con `Aprobada: sí` y sin rama abierta.
- Una tarjeta sin criterios verificables **no** está aprobada aunque diga que sí.

## Tus tres decisiones

1. **Aprobar criterios** de la slice.
2. **Decidir escaladas** (paquete de revisión).
3. **Autorizar lo irreversible**: deploy, migración, borrado, secreto, contrato público.

Todo lo demás es automático o lo puede hacer un agente.

## Modo autónomo (opcional)

Para correr sin aprobar cada paso, ver `AUTONOMY.md`: `defaultMode: yolo` con reglas `deny`
para lo irreversible y `ask` para lo destructivo. Yolo **no** ignora esas reglas; solo evita
las preguntas ordinarias.

## Reglas de commit

- **Nunca directo a `develop` ni a `main`**, ni siquiera documentos.
- Intake de un hito: rama `chore/intake-<hito>`.
- Trabajo de una slice: rama `slice/<CARD>-<slug>`.
- Merge solo con `check` verde y evidencia.
- Squash por defecto; el mensaje referencia la tarjeta.
- Push diario: la rama remota es el respaldo ante un apagón.

## Rituales

**Inicio de sesión:** `docs/estado.md` → tarjeta en curso → `git log` → próximo paso.

**Fin de sesión:** commit → push → actualizar `## Estado` (hecho, falta, próximo paso) →
liberar el lease si hay tablero.

**Después de un corte:** `docs/estado.md` o `board status` → tarjeta → journal/git log →
continuar. No releer todo.

**Después de un defecto escapado:** convertir el defecto en un check nuevo.

## Qué no hacer

- No aprobar y codear en el mismo paso.
- No mergear sin verificación independiente.
- No entregar una slice con UI sin `check --full` y sus journeys.
- No debilitar una aserción ni subir `retries` para que un journey pase.
- No empezar la slice siguiente sin cerrar la anterior.
- No usar `--force` para saltear un gate.
- No escribir números de cobertura o tests a mano.
- No commitear directo a `develop`, ni siquiera los docs del intake.

## Un hito, paso a paso

1. `/hito <descripción>` → tarjetas en `docs/cards/` y `docs/estado.md` actualizado.
2. Revisar las tarjetas y corregir criterios.
3. Commitear el intake en `chore/intake-<hito>` y mergear a `develop`.
4. Aprobar las MVP (`Aprobada: sí`).
5. `/next` → primera slice.
6. `/verify <CARD>` en una sesión nueva.
7. Mergear o rechazar.
8. Repetir con la siguiente slice.
