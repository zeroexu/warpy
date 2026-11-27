# Contrato de calidad — warpy

> Este documento define cómo se decide que algo **está bien** sin que una persona lo revise
> todo. Es el contrato que evita que la fábrica dependa de un único cuello de botella.
> Aplica junto con `SLICING.md` (qué se construye) y `ARCHITECTURE.md` (qué no se negocia).

## 0. Principios

- **Evidencia sobre opinión.** "Funciona" es un comando que sale 0, con salida y sha.
- **La cobertura es diagnóstica, no una meta.** Mide ejecución, no verificación.
- **La mutación mide si los tests sirven.** Un mutante que sobrevive es un agujero real.
- **Un test que no opera el producto no dice que el producto anda.** Los journeys
  (`JOURNEYS.md`) son la capa que falta.
- **Un solo comando de verificación.** Sin esto no hay automatización posible.
- **El verificador no es el autor.** Un agente que implementó no se aprueba a sí mismo.
- **Lo que no se puede automatizar se declara**, no se disfraza.
- **Un gate que se saltea con `--force` no es un gate;** es una sugerencia.
- **Un rojo sin artefactos no es un gate, es una interrupción.** Si el agente no puede
  diagnosticar el fallo solo, el humano vuelve a ser el cuello de botella.

## 1. El comando único de verificación (`check`)

Cada proyecto expone **un** comando que corre toda la verificación mecánica y devuelve un
código de salida claro, en dos tiers del mismo script.

```bash
make check          # rápido: código correcto
make check --full   # completo: código correcto + producto operable
```

El tier rápido ejecuta, en este orden:

1. tests;
2. typecheck;
3. lint;
4. build;
5. tests de arquitectura (reglas de dependencia);
6. cobertura y, si aplica, mutation score.

El tier `--full` agrega:

7. journeys (`JOURNEYS.md`): la app real, operada de punta a punta.

Contrato:

- **[obligatoria]** Sale `0` solo si **todo** pasa. Un fallo, sale distinto de 0.
- **[obligatoria]** Corre desde un checkout limpio, sin estado local ni pasos manuales.
- **[obligatoria]** No depende de red por defecto. Si un test la necesita, se declara.
- **[obligatoria]** Es el mismo comando en local, en CI y en la verificación de una slice.
- **[obligatoria]** Emite al final un bloque parseable de cobertura (§3.4).
- **[obligatoria]** Un fallo emite artefactos de diagnóstico (bundle de fallo,
  `JOURNEYS.md` §6). Sin artefactos, el gate no es autocorregible.
- **[obligatoria]** La verificación de una slice con superficie operable corre `--full`.
- **[recomendada]** Es idempotente y rápido de leer: resumen humano + detalle en un log.

El script es **wiring**: no contiene reglas de negocio ni lógica de test.

## 2. Evidencia

Una slice no está terminada porque "parece andar": está terminada cuando hay evidencia.

- **[obligatoria]** La evidencia linkea: comando ejecutado, resultado, sha del commit y log.
- **[obligatoria]** Los números de cobertura/mutación los escribe la herramienta, no una
  persona.
- **[obligatoria]** Si el árbol estaba sucio, se registra; la evidencia de un árbol sucio no
  vale para cerrar.
- **[recomendada]** La evidencia vive en la tarjeta (sección `## Evidencia`) y en artefactos
  del proyecto, no en un chat.

## 3. Cobertura

### 3.1 Qué medir

- **Diff antes que global.** Lo que importa por slice es lo que tocaste, no el promedio del
  repo.
- **Ramas antes que líneas.** Una línea ejecutada no implica una decisión ejercitada.
- **Nunca 100% como objetivo.** Obliga a tests artificiales y a exclusiones.

### 3.2 Política de tres niveles

1. **Gate de diff (bloquea el merge).** Cobertura de las líneas y ramas **nuevas** de la
   slice por encima del umbral del contexto.
2. **Ratchet global (tendencia).** La cobertura total no puede bajar. No se persigue un
   número: se registra y se sube de a poco.
3. **Mutation score en el núcleo (periódico).** Solo módulos críticos; nightly o pre-release,
   no en cada commit.

### 3.3 Umbrales de arranque

Son heurísticas, no dogma. Se suben de a 5 puntos por slice y se justifican si el proyecto
no las alcanza.

| Contexto | Diff lines | Diff branches | Global | Mutation | Superficie operada |
| --- | --- | --- | --- | --- | --- |
| Núcleo con dinero, auth o datos | 90 | 80 | ratchet | 80 | 100 |
| Servicio de aplicación | 80 | 70 | ratchet | 60 | 80 |
| UI / frontend | 70 | 60 | ratchet | — | 80 |
| Spike / experimental | 0 | 0 | — | — | — |
| Docs / research | sin tests | | | | — |

Ratchet: si el global de hoy es 72%, la próxima slice no puede dejarlo en 71%.

**Superficie operada** es el porcentaje de flujos de usuario de la superficie tocada que
tienen al menos un journey con oráculo O1 (`JOURNEYS.md` §2). Es la métrica que responde
"¿se probó el producto?", que la cobertura de líneas no puede responder. Se calcula por
superficie, no por repo:

```text
superficie=tasks: journeys=3, criterios_ui=4 -> operated=75.0
```

- **[obligatoria]** Se calcula contando criterios de UI de las slices cerradas de esa
  superficie contra los journeys existentes que los cubren.
- **[obligatoria]** La cifra la produce un comando versionado (`scripts/check --full`), nunca
  una persona.
- **[recomendada]** Empieza en el flujo que hoy revisás siempre a mano; subir el número es
  subir la autonomía.

### 3.4 Formato de salida

El comando de cobertura imprime, a stdout, un bloque `clave=valor`:

```text
lines=87.4
branches=74.1
diff_lines=91.0
diff_branches=85.5
mutation=72.0
```

También se acepta JSON con la forma `{"total": {"lines": {"pct": …}, …}}` (Jest/Vitest,
`coverage.py`, `cargo-llvm-cov`). Si el comando falla o no imprime algo parseable, la
verificación falla: no hay evidencia.

### 3.5 Diff coverage

Se calcula contra la base de la slice (`develop`), no contra `HEAD`:

```bash
# ejemplo genérico; el comando concreto vive versionado en el repo
<coverage-tool> --compare-branch=develop --json-report coverage-diff.json
```

El comando vive en el repo y se revisa como código. Si alguien escribe un número a mano, se
ve en el diff del PR: esa es la defensa contra la métrica inventada.

### 3.6 Crecimiento

- Subir de a **5 puntos** por vez, no de golpe.
- Un salto grande termina en `# pragma: no cover` o en tests vacíos.
- Si el número baja y nadie lo nota, el problema es la cadencia de revisión, no el umbral.

## 4. Mutation testing

Un mutante es una alteración artificial del código (cambiar `>` por `>=`, borrar una línea).
Si los tests siguen verdes, el mutante **sobrevive**: había un agujero.

- **[obligatoria]** Se corre sobre el **núcleo**: dinero, auth, permisos, cálculos, máquinas
  de estado.
- **[recomendada]** Umbral de arranque: 60% de mutantes muertos; 80% en núcleo crítico.
- **[recomendada]** Frecuencia: nightly o pre-release, no en cada commit (es caro).
- **[recomendada]** Un mutante sobreviviente en el núcleo se convierte en un test nuevo.

Herramientas por stack: `mutmut`/`cosmic-ray` (Python), Stryker (TS/JS), `cargo-mutants`
(Rust).

## 5. Calidad de los tests (más allá del número)

La cobertura no distingue un test bueno de uno inútil. Reglas:

- **[obligatoria]** Nada de tests sin asserts. Si no puede fallar, no es un test.
- **[obligatoria]** No se mockea el objeto bajo prueba.
- **[obligatoria]** Un comportamiento por test; nombre que describe el comportamiento.
- **[obligatoria]** Tests deterministas y aislados: sin orden, sin reloj real, sin red salvo
  declaración explícita.
- **[recomendada]** Fakes de los puertos en lugar de mocks ad-hoc.
- **[recomendada]** Un test que falla intermitentemente se arregla o se borra; no se ignora.
- **[recomendada]** Los algoritmos puros se prueban con entradas canónicas (fixtures).

Journeys (`JOURNEYS.md`):

- **[obligatoria]** Todo journey afirma un oráculo O1; sin aserción de estado no es un test.
- **[obligatoria]** `retries: 0`. Un reintento esconde un fallo, no lo arregla.
- **[obligatoria]** Selectores por rol y nombre, centralizados; nunca por posición ni por
  clase de presentación.
- **[obligatoria]** Prohibido debilitar una aserción para que pase. Se corrige la causa; si el
  criterio estaba mal, cambia el criterio y vuelve a `todo`.
- **[obligatoria]** Un fallo emite bundle de diagnóstico (§1, `JOURNEYS.md` §6).
- **[recomendada]** El nombre del test referencia el criterio de aceptación (`AC-2: …`).
- **[recomendada]** Un journey en cuarentena no cuenta como verde y vence.

## 6. Verificación independiente

- **[obligatoria]** Quien implementa no verifica. El verificador recibe la tarjeta, el diff y
  la salida de `check`, **no** el razonamiento del autor.
- **[obligatoria]** El verificador es **adversarial**: su trabajo es encontrar el fallo, no
  confirmar.
- **[obligatoria]** La independencia es de **fuente de evidencia**, no de autoría. Un journey
  escrito por el worker sirve si el verificador lo compara contra el criterio y lo corre en un
  checkout limpio; no sirve si lo evalúa contra el código.
- **[obligatoria]** Si la slice tiene superficie operable, el verificador corre `check --full`
  y **opera** el flujo, no solo lee el journey. Un diff no muestra si el formulario funciona.
- **[recomendada]** Distinto contexto y, si se puede, distinto modelo: reduce puntos ciegos
  correlacionados.
- **[obligatoria]** Puede rechazar con una nota concreta (`qa -> wip`), que es información,
  no un castigo.

## 7. Paquete de revisión

Lo que le llega a un humano no es el diff, es un resumen decidible:

```markdown
## Intención
<qué pedía la slice>

## Cambio
<diff stat: archivos, líneas, módulos tocados>

## Verificación
- check: <verde/rojo> · sha <...>
- tests: <n> · coverage diff: <...> · mutation: <...>
- journeys: <n> pasan / <m> fallan · superficie operada: <...>
- bundles de fallo: <links>
- evidencia: <links>

## Riesgo
<irreversible, sensible, cruza fronteras, deuda>

## Desvíos de la slice
<qué se hizo distinto y por qué>

## Decisión pedida
<mergear · revisar X · rechazar por Y>
```

El humano abre el diff solo si hay escalada o si el paquete no alcanza.

## 8. Ruteo por riesgo

| Carril | Cuándo | Quién decide |
| --- | --- | --- |
| **Auto** | gates verdes + verificador conforme, cambio reversible | máquina |
| **Muestreo** | feature normal, primera vez de un tipo de cambio | humano por muestra |
| **Humano** | auth, pagos, migraciones, borrados, infra, contrato público | humano |

Disparadores de escalada: el verificador falla dos veces, el diff toca más de N archivos,
cruza un invariante, baja el coverage, o el worker duda. Sin disparador no hay revisión
extra.

## 9. Lo que la automatización no cubre

Declararlo explícitamente, no disfrazarlo. Hay dos categorías distintas y no se mezclan.

### 9.1 Humano por decisión (no se automatiza)

- **intención de producto:** "esto no es lo que se quería";
- **riesgo e irreversibilidad:** deploy, migración, borrado, secreto, contrato público;
- **juicio estético y de marca** (los goldens detectan regresiones, no deciden gusto);
- **verificación exploratoria final** cuando el dominio lo exige (dinero, salud, legal).

Eso sigue siendo humano porque es una **decisión**, no una medición.

### 9.2 Humano por deuda (sí se automatiza; hoy no lo está)

Esta lista era la excusa perfecta para que todo terminara en tu bandeja. Cada ítem es una
deuda con dueño, no un territorio prohibido:

| Capacidad | Estado | Dueño |
| --- | --- | --- |
| Que la interfaz **opere** los flujos | automatizable hoy → `JOURNEYS.md` | worker + verificador |
| Regresión visual de pantallas clave | `JOURNEYS.md` §2 (O3) | worker |
| Accesibilidad de base (roles, nombres, contraste, foco) | `console/a11y` + `axe` en el fixture | worker |
| Error de consola o `5xx` silencioso | invariante O2 del fixture | worker |
| Texto fuera de i18n | `check-i18n` | worker |
| Concurrencia y carreras | automatizable parcial; declarar lo no cubierto | spike cuando aplique |
| Integración con sistemas reales | doble fiel; el sistema real se declara | worker |

- **[obligatoria]** Un ítem de §9.2 no puede figurar como "humano" sin dueño y sin fecha de
  conversión a check. "No se puede automatizar" es una hipótesis, no un hecho.
- **[obligatoria]** Cuando un defecto cae en §9.2, el trabajo **no** termina en el arreglo:
  termina en el check que lo habría atrapado (`FACTORY.md` §5.5).
- **[recomendada]** Revisá §9.2 en cada retro semanal: la lista debe encogerse.

## 10. Anti-patrones

- **Coverage theater:** 100% con asserts débiles.
- **Exclusiones para llegar al número** (`no cover`, `istanbul ignore`).
- **Mockear el objeto bajo prueba.**
- **Umbral global como única meta.**
- **Salto brusco de umbral** que obliga a tests artificiales.
- **`--force` como costumbre.**
- **Evidencia stale** o tomada con el árbol sucio.
- **Confiar en el autor como verificador.**

## 11. Adopción gradual

1. **Fase 0:** `check` único + tests. Sin coverage.
2. **Fase 1:** diff coverage como gate de la slice.
3. **Fase 2:** ratchet global + mutation en el núcleo.
4. **Fase 3:** journeys del flujo que hoy se revisa a mano + bundle de fallo.
5. **Fase 4:** nightly de mutación, O3 visual y reporte de superficie operada.

No se activa un nivel nuevo hasta que el anterior se cumple por costumbre, no por vigilancia.
La fase 3 es la que saca al humano de la verificación de comportamiento; sin ella, las demás
solo miden el código.

## 12. Métricas de la fábrica

- **Tiempo en `qa`:** cuánto espera el trabajo por un humano.
- **Tasa de rechazo en QA:** mide la calidad de las slices, no del código.
- **Defectos escapados:** cada uno se convierte en un check nuevo.
- **Tasa de flaky tests:** si sube, el gate pierde credibilidad.

## 13. Checklist de calidad para una slice

- [ ] `check` verde en un checkout limpio.
- [ ] criterios de aceptación cubiertos por tests o comandos.
- [ ] si hay superficie operable: `check --full` verde y journeys por criterio de UI.
- [ ] diff coverage sobre el umbral del contexto.
- [ ] cobertura global no bajó.
- [ ] superficie operada sobre el umbral del contexto.
- [ ] sin tests sin asserts ni mocks del objeto bajo prueba.
- [ ] journeys: O1 presente, selectores por rol, `retries: 0`, sin aserciones debilitadas.
- [ ] todo fallo de journey dejó bundle de diagnóstico.
- [ ] evidencia linkeada con sha.
- [ ] sin `TODO`/`FIXME` nuevos.
- [ ] si tocó el núcleo, mutation ejecutado o justificado.
- [ ] paquete de revisión generado.
