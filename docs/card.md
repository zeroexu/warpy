# <CARD-ID>: <título de la slice>

> **Slice:** propuesta · **Aprobada:** no · **Rama:** —

> Si el proyecto usa el tablero Kanban, conservá su frontmatter (`id`, `status`, `owner`,
> `branch`, `covers`, `tests_*`, `coverage_*`) y usá estas secciones como cuerpo.

## Hipótesis

<Qué creemos que hay que construir y qué aprendemos al hacerlo. Una o dos frases.>

## Alcance

- <incluido>
- <incluido>

## Fuera de alcance

- <explícitamente excluido>
- <explícitamente excluido>

## Modelo

> Omitila si la slice no cambia un proceso, un endpoint ni la navegación. El boceto es
> intención, no evidencia: los criterios y journeys siguen mandando (`SLICING.md` §3).

- Contextos: <contexto, contexto>
- Reusa: <comandos, casos de uso o entidades que ya existen>
- Flujo: <entrada → handler → caso de uso → colaboradores>
- API: <qué agrega o cambia>
- Navegación: <ruta → pantalla, si aplica>

### Boceto

```mermaid
flowchart LR
  entrada --> handler --> caso_de_uso --> colaborador
```

## Criterios de aceptación

Cada criterio declara nivel y oráculo (`SLICING.md` §3, `JOURNEYS.md` §1–§2).

- [ ] AC-1 (nivel: <unit|render|contract|journey|manual> · oráculo: <estado|invariante|visual|métrica>) <resultado observable>
- [ ] AC-2 (nivel: <...> · oráculo: <...>) <resultado observable>

> Si un criterio no se puede convertir en un test o un comando, no es criterio: moverlo a
> **Incógnitas** o a **Fuera de alcance**. Si describe una **interacción**, su nivel mínimo es
> `journey`: un test de render no lo satisface.

## Journeys

<Una línea por criterio de UI: superficie, archivo del journey y qué afirma.>

- AC-1 → `tests/journeys/<superficie>.spec.ts` — afirma: <postcondición observable>

> Sin `## Journeys` completo, la slice no pasa a `todo`. Si el proyecto aún no tiene journeys,
> esta sección registra la deuda con dueño (`QUALITY.md` §9.2).

## Incógnitas

- <qué no sabemos y cómo lo vamos a resolver: spike, medición, decisión>

## Riesgo

- <irreversible / sensible / cruza una frontera / ninguno>

## Evidencia

<poblada por la verificación: comando, resultado, sha, logs, capturas.>

## Estado

- **Hecho:** <...>
- **Falta:** <...>
- **Próximo paso:** <...>
- **Archivos tocados:** <...>
- **Preguntas abiertas:** <...>

## Estimación

<S / M / L>
