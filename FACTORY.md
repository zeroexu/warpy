# Fábrica de software — <PROYECTO / ORGANIZACIÓN>

> Plano de **operación**: cómo circula el trabajo, quién decide y qué se mide. No repite
> arquitectura ni calidad; las referencia. Si `ARCHITECTURE.md` dice cómo se escribe el
> código, este documento dice cómo se mueve.
>
> Para el día a día, ver `WORKFLOW.md`.

## 0. Principio

**El humano es la restricción.** La fábrica no existe para producir más código: existe para
que una persona **decida** sin tener que **revisar todo**. Todo lo demás se subordina a eso.

Corolarios:

- Optimizá la restricción, no lo que está aguas abajo. Revisar más rápido no sirve si llega
  demasiado.
- La fábrica produce **slices verificadas**, no features gigantes.
- **Serial por defecto.** Paralelizar antes de resolver el cuello solo agranda la cola.
- Un agente **no se aprueba a sí mismo**.
- Lo que no se puede automatizar se **declara**, no se disfraza.

## 1. Los cinco contratos

| Contrato | Responde | Artefacto |
| --- | --- | --- |
| **Trabajo** | qué es una unidad y cuándo está lista | `SLICING.md` + tarjeta |
| **Calidad** | cómo sabemos que está bien sin revisarlo todo | `QUALITY.md` + `check` |
| **Integración** | cómo entra el trabajo | `BRANCHING.md` |
| **Continuidad** | cómo se retoma tras un corte | tarjeta `## Estado` + journal |
| **Decisión** | por qué el sistema es así | `ARCHITECTURE.md` + `ADR/` |

Si falta uno, la fábrica se apoya en memoria humana. Y la memoria humana es el cuello de
botella.

## 2. El flujo

Este es el flujo **conceptual**: qué etapas existen y qué sale de cada una. No es el ritmo
diario ni lista comandos: eso es `WORKFLOW.md`, que es el mismo flujo con los pasos
operativos, los gates y sus códigos de salida. Si los dos parecen distintos, leé cuál manda
según la pregunta: **qué etapas hay** (acá) o **qué corro ahora** (`WORKFLOW.md`).

```text
idea
  → intake / refinamiento
    → slice en backlog (hipótesis + criterios)
      → [HUMANO] aprueba criterios
        → rama desde develop
          → implementación
            → check (tests, tipos, lint, build, arquitectura, cobertura)
              → verificador independiente
                → paquete de revisión
                  → [HUMANO si escala] merge
                    → release
                      → aprendizaje: defecto escapado → check nuevo
```

Etapas y salidas:

| Etapa | Entrada | Salida | Quién |
| --- | --- | --- | --- |
| Intake | idea | slice con criterios e incógnitas | planner / humano |
| Aprobación | slice | criterios aprobados | **humano** |
| Build | slice | rama con cambios | worker |
| Verificación | rama | evidencia + veredicto | verificador |
| Revisión | paquete | merge o rechazo | **humano** (si escala) |
| Release | merge | versión / despliegue | release |
| Aprendizaje | defecto | check nuevo | cualquiera |

## 3. Roles

| Rol | Hace | No hace |
| --- | --- | --- |
| **planner** | convierte ideas en slices; afina criterios e incógnitas | aprobar, implementar |
| **worker** | implementa una slice en su rama; corre `check` y `check --full` | aprobar su trabajo, mergear |
| **operator** | **opera el producto**: journeys, exploratoria, reproduce el flujo | implementar, aprobar producto |
| **verificador** | busca el fallo; corre verificación independiente; emite paquete | implementar, aprobar producto |
| **humano** | aprueba criterios, decide escaladas, autoriza lo irreversible | revisar todo el diff |
| **release** | integra y publica según política | decidir producto |

Reglas:

- **[obligatoria]** Independencia: quien implementa no verifica.
- **[obligatoria]** El verificador recibe tarjeta, diff y salida de `check`; **no** el
  razonamiento del autor.
- **[obligatoria]** Si la slice tiene superficie operable, la verificación incluye **operar**
  el flujo (`check --full` + journeys), no solo leer el diff. Un diff no muestra si el
  formulario funciona.
- **[obligatoria]** La independencia es de **fuente de evidencia**: el operator puede reusar
  el journey del worker, pero lo ejecuta contra la app real y lo compara con el criterio,
  nunca con el código.
- **[recomendada]** Distinto modelo o contexto para el verificador.
- **[obligatoria]** El worker llega hasta `qa`; el cierre lo hace otro.
- **[recomendada]** El rol **operator** puede ser el mismo verificador en otro paso; lo que no
  puede es ser el worker.

## 4. Los tres puntos de contacto humano

Solo tres, y los tres son decisiones, no revisiones:

1. **Aprobar los criterios** de la slice (minutos, antes de codear).
2. **Decidir sobre una escalada** cuando el paquete de revisión la marca.
3. **Autorizar lo irreversible**: deploy, migración, borrado, secreto, contrato público.

Todo lo demás es automático o puede serlo. Si aparecés en un cuarto punto, preguntate si es
una decisión o una revisión encubierta.

## 5. Rituales

Los rituales son lo que hace que el sistema se sostenga sin memoria.

### 5.1 Intake / refinamiento

- **[recomendada]** Timebox corto; una idea por slice.
- **[obligatoria]** Una slice sin criterio de aceptación verificable no pasa a `todo`.
- **[obligatoria]** Las incógnitas se listan; si bloquean, se convierten en spike.
- **[recomendada]** No retro-cargar un backlog histórico: solo el trabajo realmente abierto.

### 5.2 Inicio de sesión (rehidratar)

1. `board status` (o `git status` + `git log`).
2. Abrir la tarjeta en curso y leer `## Estado`.
3. Revisar el journal desde el último cursor.
4. Continuar desde el "Próximo paso".

### 5.3 Fin de sesión (guardar)

1. Commit de lo que funcione o deje el árbol coherente.
2. Push de la rama (respaldo ante apagón).
3. Actualizar `## Estado`: qué se hizo, qué falta, próximo paso.
4. Liberar el lease si el tablero lo usa.

### 5.4 Merge

Checklist de `BRANCHING.md` §4. El humano mergea solo si hay escalada; si no, el merge es
mecánico y auditado.

### 5.5 Retro por defecto escapado

Un defecto que llegó más allá de `qa` no se "arregla y listo": se agrega el check que lo
habría atrapado. Ese es el loop que hace que el trabajo humano se achique.

## 6. Ruteo por riesgo

| Carril | Cuándo | Decisión |
| --- | --- | --- |
| **Auto** | gates verdes + verificador conforme + cambio reversible | máquina |
| **Muestreo** | feature normal; primera vez de un tipo de cambio | humano por muestra |
| **Humano** | auth, pagos, migraciones, borrados, infra, contrato público | humano |

Disparadores de escalada (sin disparador, no hay revisión extra):

- el verificador falla dos veces;
- el diff cruza una frontera de módulo o un invariante;
- toca más de N archivos o N módulos;
- baja la cobertura global;
- el worker declara una duda;
- el cambio es irreversible o sensible.

El muestreo debe ser **real**: una muestra aleatoria además de las escaladas. Un humano que
aprueba todo sin leer es peor que no tener gate.

### 6.1 Ratchet de autonomía

Los carriles no son una etiqueta estática: **se ganan y se pierden con evidencia**. Sin esto,
el carril Auto nunca crece y el humano sigue aprobando lo mismo para siempre.

- **[obligatoria]** El carril se decide **por categoría de cambio**, no por diff individual.
  Una categoría es una superficie + tipo de cambio (p. ej. "ABM de una entidad", "validación
  de formulario", "endpoint de lectura").
- **[obligatoria]** Una categoría arranca en `humano`. Solo llega a `auto` por promoción.
- **[obligatoria]** La decisión vive versionada en `docs/lanes.md`, con historial. Es
  auditable: se ve cuándo y por qué se promovió.

**Promoción** (`humano` → `muestreo` → `auto`): una categoría sube un escalón cuando acumula
**N slices consecutivas** con:

1. `check --full` verde;
2. verificador conforme;
3. **0 defectos escapados** de esa categoría;
4. superficie operada sobre el umbral (`QUALITY.md` §3.3).

`muestreo` → `auto` exige además que el humano haya aprobado las muestras sin correcciones.

**Degradación** (automática, sin discusión): un defecto escapado que caiga en una categoría
la baja **un escalón** y abre un journey nuevo que lo habría atrapado. El escape queda
registrado en `docs/lanes.md`.

- **[obligatoria]** Un journey en cuarentena o un gate flaky **congelan** las promociones de
  su categoría.
- **[obligatoria]** El carril nunca promueve lo que `AUTONOMY.md` marca `ask` o `deny`
  (irreversible). El ratchet mueve **revisión**, no permisos.
- **[recomendada]** Revisá el tablero de carriles en la retro semanal; si nada se promueve
  en un mes, el gate tiene un problema, no el humano.

## 7. WIP y cola

- **[obligatoria]** `wip_limit: 1` (o 2: una en `wip`, una en `qa`).
- **[obligatoria]** La columna `qa` es la bandeja del humano y tiene su propio límite.
- **[recomendada]** Si `qa` está llena, la fábrica **deja de producir**: es pull, no push.
- **[recomendada]** Medí el tiempo en `qa`; si es la restricción, mejorá las slices y los
  checks, no la velocidad de revisión.

## 8. Métricas

| Métrica | Qué mide | Uso |
| --- | --- | --- |
| **Tiempo en `qa`** | espera por el humano | detectar la restricción |
| **Tasa de rechazo en QA** | calidad de las slices | mejorar intake y criterios |
| **Defectos escapados** | agujeros de verificación | convertirlos en checks |
| **Superficie operada** | % de flujos con journey (`QUALITY.md` §3.3) | medir cuánto ve el gate |
| **Escapes por categoría** | dónde el gate sigue ciego | decidir degradaciones y journeys nuevos |
| **Carriles promovidos** | cuánto trabajo salió del carril humano | medir si el cuello se achica |
| **Tasa de flaky tests** | credibilidad del gate | arreglar o borrar |
| **Lead time** | idea → `done` | tendencia, no objetivo |

- Cadencia: una revisión corta por semana.
- Nada de métricas de vanidad (líneas de código, cobertura como meta).
- Si una métrica no cambia una decisión, no la midas.
- **Señal de que el cuello se está moviendo:** el tiempo en `qa` baja *y* el carril humano se
  achica. Si el tiempo en `qa` baja pero todos los cambios siguen siendo `humano`, solo estás
  revisando más rápido, no resolviendo la restricción.

## 9. Implementación en Command Code

- **[obligatoria]** `AGENTS.md` corto en el proyecto + un skill con el playbook
  (`factory` / `kanban-board`), en lugar de duplicar el proceso en cada archivo.
- **[opcional]** Tablero Kanban: `cards/`, `board next --claim`, `board verify`, leases.
  Sin tablero, la tarjeta y `## Estado` siguen siendo necesarios.
- **[recomendada]** Verificador como sub-agente con contexto limpio.
- **[recomendada]** `plan` mode para explorar antes de tocar código.
- **[obligatoria]** Permisos: permitir `check`, tests y git de lectura; pedir confirmación
  para push; denegar operaciones destructivas.
- **[recomendada]** Worktrees solo cuando haya paralelismo real; hoy no hace falta.

## 10. Adopción por fases

1. **Fase 0 — serial manual.** Un proyecto, un agente, merge a mano. El humano revisa todo.
2. **Fase 1 — contrato de calidad.** `check` único + evidencia + verificador independiente.
3. **Fase 2 — decisión por excepción.** Paquete de revisión + ruteo por riesgo + métricas.
4. **Fase 3 — bootstrap.** `templates/bootstrap.sh` (scaffold ejecutable) + `/bootstrap` para
   proyectos nuevos.
5. **Fase 4 — paralelismo.** Solo si una métrica demuestra que la restricción ya no es el
   humano.

No se salta una fase porque el siguiente nivel no se sostiene sin el anterior.

## 11. Lo que no construir todavía

Orquestador multi-agente, colas paralelas, dashboards, auto-deploy, base de datos de estado.
Con branching serial no se necesitan y agrandan la superficie antes de que el flujo base
esté probado. Se agregan cuando una métrica lo pida.

## 12. Anti-patrones

- **Humano como sello de goma:** aprueba sin leer. Peor que no tener gate.
- **Revisar diffs en vez de criterios:** te devuelve al cuello de botella.
- **Revisar a mano lo que el producto podría operar:** el gate mira código y el humano mira
  la app. Es el mismo cuello, disfrazado de rigor.
- **Un gate ciego con ratchet:** si nada promueve carriles, la autonomía es decorativa.
- **Paralelizar antes de resolver la restricción:** más cola, mismo throughput.
- **Tablero como burocracia:** tarjetas que nadie mueve; el board se abandona.
- **Spec congelada:** cascada con otro nombre.
- **`--force` como costumbre:** el gate deja de existir.
- **Métricas de vanidad:** miden actividad, no decisiones.

## 13. Checklist para operar

- [ ] `ARCHITECTURE.md`, `CONVENTIONS/`, `SLICING.md`, `BRANCHING.md`, `QUALITY.md` presentes.
- [ ] `check` único verde desde un checkout limpio.
- [ ] Template de tarjeta con criterios y `## Estado`.
- [ ] Roles definidos y verificador independiente.
- [ ] Matriz de escalada y carril de muestreo.
- [ ] Rituales de inicio, fin y merge.
- [ ] Métricas de `qa`, rechazo y escapes.
- [ ] Bootstrap para el próximo proyecto.
