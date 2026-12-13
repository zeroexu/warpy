# Slicing vertical y SDD orgánico

> La spec no precede al sistema: lo acompaña. Se escribe la slice que se va a construir,
> no el sistema completo. El código enseña y la slice se afina. La especificación completa
> de antemano degenera en cascada: se diseña un mundo que todavía no existe y después se
> repara hasta que encaje.

## 1. Qué es una slice

Una unidad de trabajo que atraviesa todas las capas necesarias para producir un
**resultado observable de punta a punta**.

Debe cumplir:

- **End-to-end:** toca lo mínimo de cada capa para funcionar, no una capa sola.
- **Observable:** hay una forma concreta de ver el resultado (comando, endpoint, pantalla).
- **Pequeña:** entra en una sesión de trabajo; si no, se parte.
- **Independiente:** se puede mergear sin esperar otra slice.
- **Verificable:** sus criterios se ejecutan, no se interpretan.
- **Una sola intención:** si el título necesita "y", son dos slices.

## 2. Qué NO es una slice

- Una capa ("hacer la capa de persistencia").
- Un refactor aislado: es habilitador, va dentro de una slice o como deuda explícita.
- Una migración sin resultado observable.
- La mitad de una feature ("el backend del login").
- Una spec de sistema disfrazada de tarea.

## 3. Anatomía de la tarjeta

```markdown
## Hipótesis
<Qué creemos que hay que construir y qué aprendemos al hacerlo.>

## Alcance
- <incluido>
- <incluido>

## Fuera de alcance
- <explícitamente excluido>

## Criterios de aceptación
- [ ] AC-1 (nivel: <unit|render|contract|journey|manual> · oráculo: <estado|invariante|visual|métrica>) <resultado observable>
- [ ] AC-2 (nivel: <...> · oráculo: <...>) <resultado observable>

## Journeys
- <superficie y archivo donde vive el journey de cada criterio de UI>

## Incógnitas
- <qué no sabemos todavía y cómo lo vamos a resolver>

## Evidencia
<poblada por la verificación: comando, resultado, logs, links, bundles de fallo>

## Estado
<para retomar: qué se hizo, qué falta, archivos tocados, próximo paso>

## Estimación
<relativa: S / M / L>
```

Regla: si un criterio de aceptación no se puede convertir en un check, no es criterio:
es una opinión. Moverla a **Incógnitas** o a **Fuera de alcance**.

**Corolario que cierra el agujero:** "no se puede convertir en un check" ya no es una excusa
de UI. Un criterio que describe una **interacción** se convierte en un **journey**
(`JOURNEYS.md` §3); si el proyecto todavía no tiene esa capa, el criterio deja una **deuda
declarada** con dueño (`QUALITY.md` §9.2), no desaparece.

- **[obligatoria]** Todo criterio declara `nivel` y `oráculo`.
- **[obligatoria]** Un criterio de interacción con nivel `unit` o `render` está mal
  especificado: es el test que verifica que "se renderiza" y deja el flujo roto.
- **[obligatoria]** Una slice con superficie operable incluye la sección `## Journeys`
  completa antes de pasar a `todo`.
- **[obligatoria]** Un criterio sin oráculo O1 (solo `O4`/juicio) no puede cerrar la slice;
  se convierte en exploración y su hallazgo genera un criterio nuevo.

## 4. Ciclo de vida

```text
backlog -> todo -> wip -> qa -> done
             ^                    |
             |____________________|  (solo si cambian los criterios)
```

| Estado | Significa | Quién lo mueve |
| --- | --- | --- |
| `backlog` | idea cruda, hipótesis | cualquiera |
| `todo` | criterios de aceptación aprobados | **humano** |
| `wip` | en construcción; el cuerpo puede cambiar | worker |
| `qa` | lista para verificar / mergear | worker o verificador |
| `done` | mergeada y con evidencia | humano o verificador |

Reglas:

- **DoR = lista para empezar, no completa.** En `todo` se aprueban los criterios, no cada
  detalle de implementación.
- En `wip` la slice se afina. Si cambian los **criterios de aceptación**, vuelve a `todo`
  para re-aprobación.
- En `qa` no se agrega alcance: se verifica lo acordado.
- `done` exige evidencia, no una opinión.

## 5. Stop rule (anti-cascada)

Si una slice cumple **cualquiera** de estas condiciones, no se sigue reparando:

- más de **3 iteraciones** sobre el mismo problema;
- toca **más de N archivos** o cruza más de una frontera de módulo (definí N en el proyecto);
- sus criterios no se pueden verificar;
- aparece una decisión estructural no prevista.

Acciones: **partir la slice**, o convertirla en **spike**. Reparar más allá de ese punto
es la cascada con otro nombre.

## 6. Spikes

Un spike es una slice **timeboxed** que produce conocimiento, no código de producción.

- Tiene una pregunta concreta.
- Tiene un límite de tiempo.
- Su salida es una decisión, un ADR o un prototipo descartable.
- No se mergea como feature; se documenta.

## 7. Walking skeleton

La primera slice de un sistema debe ser el camino más delgado de punta a punta, aunque sea
feo: entrada → lógica mínima → salida observable. Valida integración y despliegue antes de
profundizar. Después se engorda por slices.

## 8. Definition of Done

Una slice está terminada cuando:

- [ ] todos los criterios de aceptación están marcados;
- [ ] el comando único de verificación sale verde (ver `QUALITY.md` §1);
- [ ] si hay superficie operable, `check --full` verde y un journey por criterio de UI;
- [ ] la cobertura del diff está sobre el umbral del contexto (ver `QUALITY.md` §3);
- [ ] la superficie operada está sobre el umbral del contexto;
- [ ] la evidencia está linkeada (log, test, captura, salida, bundle de fallo);
- [ ] si cambió una decisión estructural, hay ADR;
- [ ] no se agregaron `TODO`/`FIXME` nuevos;
- [ ] la sección `## Estado` refleja el resultado final;
- [ ] si el proyecto usa tablero, `verify` pasó y se movió con el CLI.

## 9. Reglas anti-cascada

1. Escribí la slice, no el sistema.
2. Resolvé las incógnitas primero (spike), no al final.
3. No hay "diseño completo" antes de empezar: hay invariantes y una hipótesis.
4. Cada defecto escapado se convierte en un check nuevo.
5. La arquitectura no se re-litiga dentro de una slice; se detiene y se decide con ADR.
6. Si la slice no cabe en una sesión, se parte. No se "sigue un poco más".

## 10. Relación con la arquitectura

Los invariantes de `ARCHITECTURE.md` son fijos dentro de una slice. Si una slice necesita
cambiarlos, **primero** se escribe el ADR, **después** se ajusta la slice. Nunca al revés.
