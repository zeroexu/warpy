# Journeys — verificación del comportamiento

> `QUALITY.md` responde "¿el código es correcto?". Este documento responde **"¿el producto
> funciona cuando alguien lo opera?"**. Son preguntas distintas: un componente puede mapear
> props a HTML perfectamente y el flujo seguir roto.
>
> Un test que no opera el producto no puede decirte que el producto anda. Sin esta capa, el
> humano es la única interfaz que se prueba, y eso convierte al humano en el cuello de botella.
>
> Las mecánicas por stack viven en `CONVENTIONS/e2e-web.md`. Los templates ejecutables,
> en `templates/journeys/`.

## 0. Principio

**Ningún gate puede ver lo que no ejecuta.** La cobertura mide líneas, no comportamiento. Un
diff no dice si el formulario se puede enviar. Por eso:

- **[obligatoria]** Toda superficie que un humano usaría tiene al menos un **journey** que la
  opera, o una **deuda declarada** con dueño y fecha.
- **[obligatoria]** Un journey no es un test de render. Opera la app real: entrada de usuario,
  navegación, estado.
- **[obligatoria]** Un rojo que el agente no pueda diagnosticar por sí mismo no es un gate: es
  una interrupción. Todo fallo emite un **bundle de fallo** (§6).

## 1. Niveles de verificación

Cada criterio de aceptación declara **en qué nivel se ejercita**. No todos necesitan el mismo
nivel; lo que no se acepta es no declararlo.

| Nivel | Qué ejecuta | Qué puede afirmar | Qué **no** puede afirmar | Coste |
| --- | --- | --- | --- | --- |
| `unit` | una función o entidad | que una transformación es correcta | que el flujo funciona | ms |
| `render` | un componente aislado | que props → salida | que la integración funciona | ms |
| `contract` | un adaptador contra el sistema real o doble fiel | que el borde traduce bien | que la experiencia funciona | s |
| `journey` | **el producto real**, de punta a punta | que el flujo cumple el criterio | nada fuera del camino recorrido | s–min |
| `exploratory` | el producto real, **sin camino fijo** | que hay un defecto no previsto | que el producto está completo | min |
| `manual` | un **procedimiento escrito** que una persona corre | que la medición dio el número declarado | que se repite solo | min |

- **[obligatoria]** Un criterio de aceptación de UI **no** se satisface con `unit` ni `render`
  si describe una interacción. Ese es exactamente el agujero que este documento cierra.
- **[obligatoria]** `manual` **no es una excusa** para no automatizar. Se admite solo cuando
  el criterio mide algo que hoy no tiene instrumentación (RAM, latencia de arranque, consumo
  de un binario) y **exige un procedimiento reproducible**: el documento que lo describe fija
  escenario, build y umbral, y el resultado se registra con fecha. Un `manual` sin documento
  es una opinión.
- **[recomendada]** Bajá de nivel solo con una razón escrita en la slice ("este criterio es
  puramente de cálculo").

## 2. Oráculos

Un journey no vale por recorrer pantallas: vale por lo que **afirma**. Los oráculos van de
más fuerte a más débil.

| Oráculo | Qué afirma | Cierra una slice |
| --- | --- | --- |
| **O1 — estado declarado** | postcondición en vocabulario de usuario: texto, URL, fila, valor, contador | sí |
| **O2 — invariantes** | cero errores de consola, cero 4xx/5xx, sin overflow, sin violaciones `axe` serias, todo texto vía i18n | sí |
| **O3 — diferencial visual** | la pantalla no cambió fuera de lo esperado (golden) | sí, para regresión |
| **O4 — juicio de LLM** | "se ve razonable" | **no**, solo propone |

- **[obligatoria]** Todo journey tiene al menos un **O1**. Un journey sin aserción de estado
  es una captura de pantalla con pasos.
- **[obligatoria]** Los **O2** se verifican por fixture compartido, no journey por journey
  (§5). Un 500 silencioso no puede pasar el gate.
- **[recomendada]** **O3** empieza como advisory y se promueve a gate cuando el ruido esté bajo.
- **[obligatoria]** **O4 nunca cierra**. Sirve para descubrir y para escribir O1 nuevos, no
  para aprobar. Un LLM validando el bug que él mismo escribió es el oráculo circular de §9.

## 3. Qué es un journey

Unidad de verificación de comportamiento, derivada de **un criterio de aceptación**.

- Nombra el criterio que cubre: `test("AC-2: al guardar, la fila aparece en la lista")`.
- Recorre el camino mínimo que ese criterio necesita.
- Afirma un **O1**; el resto de invariantes es automático.
- Usa vocabulario de usuario, no de implementación: "Guardar", no `button.submit`.
- Sembla sus propios datos (§4) y no depende de otro journey.

**[obligatoria]** Un journey por criterio observable de punta a punta. Si dos criterios
necesitan el mismo camino, se separan las aserciones, no se duplica el camino entero.

## 4. Determinismo

Un gate flaky es peor que no tener gate: se aprende a ignorarlo y deja de ser gate.

- **[obligatoria]** Instancia **efímera** por corrida: base de datos y almacenamiento
  temporales, creados y destruidos por el runner. Nunca contra un entorno compartido.
- **[obligatoria]** Datos **sembrados** por el propio journey o por un fixture, con
  identificadores únicos por corrida. Nada de "lo que había".
- **[obligatoria]** Sin red externa salvo declaración explícita en la slice.
- **[obligatoria]** `retries: 0` en el gate. Un test que necesita reintentos está roto; se
  arregla o se pone en cuarentena declarada (§10).
- **[obligatoria]** Sin reloj real, sin `sleep` como sincronización: se espera por estado
  observable.
- **[recomendada]** Mismo navegador y viewport en local y en CI; fijados como configuración,
  no como default del runner.

## 5. Invariantes como fixture

Los O2 no se repiten en cada journey: los aplica un fixture que envuelve todos.

- **[obligatoria]** Un fixture falla el test si en la ventana del journey aparece:
  - un error de consola o `pageerror`;
  - una petición con estado `>= 400` no esperada por el criterio;
  - una violación `axe` de impacto `serious`/`critical`;
  - overflow horizontal evitable en el viewport declarado.
- **[recomendada]** Las excepciones se declaran junto al journey (`allow: { console: [...] }`)
  y se revisan en el diff: una excepción nueva es una decisión visible.

Esta es la pieza que hace que un agente pueda detectar fallos que nadie le programó: los
invariantes se afirman en **todos** los journeys sin escribir una línea extra por flujo.

## 6. Bundle de fallo

**Esta sección es lo que decide si el agente cicla solo o te devuelve el trabajo.** Un rojo
sin artefactos te obliga a intervenir; un rojo con artefactos se autocorrige.

- **[obligatoria]** Cada fallo emite, en un directorio por journey:

```text
artifacts/journeys/<journey>/
  trace.zip          # traza de Playwright: pasos, DOM por paso, red
  screenshot.png     # pantalla completa en el momento del fallo
  a11y.txt           # árbol de accesibilidad en el fallo
  console.log        # mensajes y errores de consola
  network.log        # peticiones con estado, cuerpos de error
  dom.html           # HTML del documento en el fallo
  meta.json          # criterio, seed, sha, navegador, viewport, retries
```

- **[obligatoria]** Un resumen parseable en `artifacts/journeys/report.json` y un comando que
  lo imprima en forma legible (`templates/journeys/report-failures.mjs`).
- **[obligatoria]** El bundle se sube como artefacto de CI y se linkea en la tarjeta.
- **[recomendada]** Si el bundle no alcanza para diagnosticar, se **agrega** información al
  bundle: no se pide el diagnóstico a un humano.

## 7. Dónde se enchufa

- **[obligatoria]** `scripts/check` sigue siendo el **único** comando. `scripts/check --full`
  agrega la capa de comportamiento. Mismo script, mismo contrato, distinto coste.
- **[obligatoria]** La verificación de una slice con superficie operada corre `--full`.
- **[obligatoria]** CI corre `--full` en `develop` y `main`; en PR, `--full` si el diff toca
  una superficie con journeys.
- Las journeys viven en un tier separado porque son lentas, no porque sean opcionales.

## 8. Exploratoria

No todo defecto se puede prever. La exploratoria cubre lo que ningún guion cubre.

- **[recomendada]** Es una etapa del loop, no un reemplazo: el agente opera la app con un
  objetivo ("crear, editar, borrar una tarea rota") y reporta lo que rompe.
- **[obligatoria]** Su salida es **conocimiento**: cada defecto encontrado se convierte en un
  journey nuevo (O1) o en un invariante (O2). Si no deja un check, se perdió.
- **[obligatoria]** Un hallazgo de exploratoria nunca se "arregla y listo": primero el check
  que lo habría atrapado (`FACTORY.md` §5.5).
- **[recomendada]** Distinto contexto del que implementó: si el autor explorara lo suyo, el
  sesgo es el mismo que el del test unitario.

## 9. Anti-circularidad

El riesgo real: el agente escribe el journey leyendo el código, y valida el bug.

- **[obligatoria]** El journey se deriva del **criterio de aceptación**, no de la
  implementación. Si el criterio no alcanza para escribirlo, el criterio está incompleto.
- **[obligatoria]** El verificador compara **journey contra criterio**, no journey contra
  código. Un journey que afirma algo distinto del criterio es el hallazgo.
- **[obligatoria]** No se ajusta la aserción para que pase. Se corrige la causa; si el criterio
  estaba mal, cambia el criterio y vuelve a `todo` (`SLICING.md` §4).

## 10. Cuarentena

- **[obligatoria]** Un journey flaky se marca en cuarentena con motivo y dueño, y **no cuenta
  como verde**. Se arregla o se borra.
- **[obligatoria]** La cuarentena tiene límite: superado el plazo, el gate falla. Una deuda
  que no vence no es deuda, es el estado normal.
- **[recomendada]** Un journey en cuarentena bloquea la promoción de carril de su categoría
  (`FACTORY.md` §6).

## 11. Anti-patrones

- **E2E theater:** journeys superficiales que recorren pantallas sin afirmar nada (solo O4).
- **Pirámide aplanada:** exigir journey para todo desde el día uno. Gate lento y frágil.
- **Journey leído del código:** valida el bug. §9.
- **`sleep` como sincronización:** flakiness garantizada.
- **Selector por CSS de presentación:** `.btn-primary > div:nth-child(2)` se rompe con el
  primer refactor de estilo.
- **Reintentos para esconder flakes:** convierte un fallo real en intermitente.
- **Bundle incompleto:** el agente no puede diagnosticar y te interrumpe. Es el anti-patrón
  que mantiene el cuello de botella.
- **Exploratoria sin salida:** hallazgos que no se convierten en checks.

## 12. Adopción por fases

1. **Fase 0 — un journey.** El flujo que hoy revisás a mano siempre. O1 + O2. Bundle completo.
2. **Fase 1 — journeys por criterio.** Toda slice con superficie operada trae su journey.
3. **Fase 2 — exploratoria en el loop.** El agente opera libremente antes de entregar.
4. **Fase 3 — O3 visual y ratchet de carril.** Golden de pantallas clave; las categorías con
   historial verde se promueven a auto.

No se saltea una fase: el ratchet de autonomía sobre un gate ciego solo automatiza la ceguera.
