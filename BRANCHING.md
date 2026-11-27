# Branching síncrono

> Una rama a la vez. Nace de `develop` actualizado, se mergea al terminar, y la siguiente
> nace del `develop` ya actualizado. Es serial por diseño: elimina conflictos de
> integración y evita el "arreglo y arreglo" de tener varias cosas a medio hacer.

## 1. Ramas

| Rama | Propósito | Vida |
| --- | --- | --- |
| `main` | releases estables | permanente |
| `develop` | integración del trabajo terminado | permanente |
| `slice/<CARD>-<slug>` | una slice | hasta el merge |
| `spike/<slug>` | experimento timeboxed | descartable |
| `hotfix/<slug>` | corrección urgente desde `main` | hasta el merge |

Nunca se commitea directo a `main` ni a `develop`. `develop` se protege en CI.

## 2. Ciclo

1. `develop` al día (`git pull`).
2. Tomar la tarjeta con criterios de aceptación **ya aprobados**.
3. Crear la rama: `slice/<CARD>-<slug>`.
4. Commits pequeños y frecuentes.
5. Verificar y registrar evidencia.
6. Mergear a `develop` cuando la evidencia está completa.
7. Mover la tarjeta a `done`; la siguiente slice nace de `develop` actualizado.

## 3. Reglas

- **WIP limit 1** (o 2 si querés una en `wip` y una en `qa` esperando merge).
- **No ramas largas.** Si una rama vive más de N días, se parte la slice o se replantea.
- **No merge sin evidencia.** Ver `SLICING.md` §8.
- **Commits pequeños.** Un commit, una intención. Mensaje con el id de la tarjeta.
- **Push diario.** La rama remota es el respaldo ante un apagón.
- **Squash por defecto** al mergear, con mensaje que referencie la tarjeta. Un historial
  lineal en `develop` hace que cada entrada sea una slice.
- **Nunca** commitear secretos, artefactos generados ni `.env`.

## 4. Merge checklist

- [ ] criterios de aceptación verdes;
- [ ] `check` verde en CI (tests, tipos, lint, build y arquitectura);
- [ ] si hay superficie operable: `check --full` verde y journeys por criterio de UI;
- [ ] cobertura del diff sobre el umbral del contexto (`QUALITY.md` §3);
- [ ] superficie operada sobre el umbral del contexto;
- [ ] evidencia linkeada en la tarjeta (incluidos bundles de fallo si hubo);
- [ ] ADR si cambió una decisión estructural;
- [ ] `docs/lanes.md` actualizado si la categoría cuenta para promoción o degradación;
- [ ] sección `## Estado` actualizada;
- [ ] sin secretos ni archivos generados (`artifacts/` gitignoreado);
- [ ] `develop` actualizado y sin conflictos.

## 5. Recuperación tras un apagón

El estado no está en la cabeza: está en la tarjeta, la rama y el journal.

1. `board status` (o `git status` + `git log --oneline`) → qué estaba en curso.
2. Abrir la tarjeta → leer `## Estado` (qué se hizo, qué falta, próximo paso).
3. Si el proyecto usa tablero: `board show <CARD>` y el journal desde el último cursor.
4. Revisar la rama: `git log --oneline`, `git status`, `git diff`.
5. Continuar desde el "Próximo paso".

Hábitos que hacen que esto funcione:

- commit temprano y frecuente;
- push de la rama todos los días;
- actualizar `## Estado` al cerrar cada sesión;
- no dejar trabajo importante solo en memoria o en el working tree;
- si quedó un lease huérfano, liberarlo con el mecanismo del tablero (`unlock --force`,
  humano) y dejarlo auditado.

## 6. Excepciones

- **Hotfix:** se corta de `main`, se corrige, se mergea a `main` y se vuelve a integrar a
  `develop`. No se saltea la verificación; se acelera.
- **Spike:** rama descartable, timeboxed, no se mergea como feature.
- **Paralelismo:** no se habilita sin cambiar este documento y registrar un ADR. Si el
  cuello de botella es la revisión, paralelizar solo agranda la cola.

## 7. Por qué síncrono

- Siempre se parte de lo último mergeado: no hay drift.
- Una sola cosa en vuelo: el `wip_limit` es real, no una sugerencia.
- El merge es el único punto de integración: fácil de auditar.
- El costo es throughput acotado; se compensa reduciendo lo que llega al humano
  (verificación independiente y evidencia), no abriendo más ramas.
