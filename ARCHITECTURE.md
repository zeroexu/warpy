# Arquitectura — warpy

> Convención de ingeniería **agnóstica de framework**. Define el esqueleto: módulos por
> contexto, dominio puro, puertos y adaptadores, composition root y reglas de dependencia
> verificables. Cada plataforma añade un **anexo** en `CONVENTIONS/` que fija únicamente
> **dónde está el borde**.
>
> Este documento no describe features ni backlog: eso vive en `SLICING.md` y en las slices.
> Si el documento y el código discrepan, se decide cuál está equivocado y se corrige ese.

> **Nota de idioma.** La prosa va en español. Nombres de carpetas, clases, puertos y ficheros
> van en **inglés**, igual que en el código y los logs.

## 0. Cómo leer este documento

Cada regla lleva una fuerza:

- **[obligatoria]** — si se incumple, el diseño se degrada. Es un **invariante**. Cuando es
  posible, hay un test o un linter que lo verifica.
- **[recomendada]** — el camino por defecto. Se puede desviar, pero con una razón escrita.
- **[opcional]** — útil en proyectos grandes. No la impongas si solo añade ceremonia.

**Principio rector.** Una regla solo se justifica si **(a)** evita un fallo concreto o
**(b)** elimina una decisión recurrente. Si no hace ninguna de las dos, es ceremonia: fuera.
Preferimos cinco reglas ejecutables a veinte en prosa.

**Las preguntas para colocar código nuevo:**

1. ¿Habla con el exterior (proceso, red, disco, plataforma, framework)? → `infrastructure/`.
2. ¿Transforma datos sin tocar nada externo (parsear, serializar, calcular)? → `domain/`.
3. ¿Orquesta puertos para cumplir un caso de uso? → `application/`.
4. ¿Es cableado o un entrypoint? → `apps/`.
5. ¿No depende de nada y no tiene identidad? → `shared/`.

## 1. Principios

- **[obligatoria] Un módulo por contexto, no una carpeta por capa.** Un cambio en un caso de
  uso toca una sola carpeta de primer nivel.
- **[obligatoria] El dominio no conoce la infraestructura.** En `domain/` no entra un proceso,
  una petición HTTP, una ruta del sistema de ficheros ni una API de la plataforma.
- **[obligatoria] Los puertos se declaran en el dominio; los adaptadores viven en
  infraestructura.** El dominio declara lo que *necesita*, no lo que *existe*.
- **[obligatoria] La inyección es explícita.** Sin contenedores mágicos: se instancia a mano
  en el *composition root*.
- **[obligatoria] El borde traduce dos cosas: los datos *y* los errores.** Parsear es la
  mitad; clasificar el fallo externo en una taxonomía es la otra.
- **[obligatoria] El entrypoint no contiene reglas de negocio.** Valida la entrada, orquesta
  casos de uso de uno o varios módulos y traduce el error.
- **[recomendada] Nada de ceremonia sin razón.** No crees una carpeta, un puerto o una capa
  "por si acaso". Tres líneas parecidas son mejores que una abstracción prematura.

## 2. Estructura de un módulo

La forma es siempre la misma; el anexo de la plataforma fija las raíces y las extensiones.

```text
shared/                    # value objects + funciones puras. No depende de nada del proyecto.
config/                    # configuración validada (no constantes sueltas)
modules/
  <context>/
    domain/                # lenguaje del negocio, cero dependencias técnicas
      entities/            # entidades del módulo
      ports/               # interfaces que el dominio NECESITA
      errors/              # taxonomía de errores de dominio
      <algoritmo>.<ext>    # transformaciones puras (parsers, builders)
    application/           # casos de uso: orquestan puertos, no saben de infra
      use_cases/
    infrastructure/        # adaptadores que implementan los puertos
      <adapter>/
        models.<ext>       # DTOs del mundo exterior
        mappers.<ext>      # model <-> entity, y error externo -> error de dominio
        adapter.<ext>      # implementación del puerto
apps/
  <entrypoint>/            # composition root + entrypoints de la plataforma
tests/                     # fakes + contrato ejecutable de arquitectura
```

**Un módulo por contexto**, no una carpeta por capa. Si un módulo crece hasta tener dos
lenguajes del negocio, probablemente son dos módulos.

La UI sigue `DESIGN.md` y el perfil `CONVENTIONS/ui-web.md`. La presentación no define
colores, spacing ni tamaños fuera de tokens.

## 3. Reglas de dependencia

**[obligatoria]** La regla más importante del layout.

| Desde | Puede importar | **No** puede importar |
| --- | --- | --- |
| `shared/` | solo la librería estándar | cualquier módulo, `apps/` |
| `modules/A/domain/` | `shared`, el `domain/` de otro módulo | `A/application`, `A/infrastructure`, la plataforma |
| `modules/A/application/` | `A/domain`, `A/application`, `shared`, el `domain/` de otro módulo | `A/infrastructure`, `A/presentation`, capas no-`domain` de otro módulo |
| `modules/A/infrastructure/` | `A/domain`, `A/application`, `A/infrastructure`, `shared`, el `domain/` de otro módulo, librerías externas | `A/presentation`, capas no-`domain` de otro módulo |
| `modules/A/presentation/` | `A/domain`, `A/application`, `shared` | `A/infrastructure`, capas no-`domain` de otro módulo |
| `apps/*` | `domain` y `application` de N módulos, `infrastructure` **solo para instanciar** | usar infraestructura de otro módulo para lógica |

**Entre módulos:** un módulo importa de otro **solo su `domain/`** (entidades y puertos).

**Y se verifica, no se confía.** Cada anexo indica la herramienta: test de imports en Rust,
`dependency-cruiser`/`eslint-plugin-boundaries` en TypeScript, `import-linter` en Python. Es
el mejor retorno por línea de todo el documento: convierte una convención en un contrato
ejecutable.

## 4. Puertos y adaptadores

- **[obligatoria]** Los puertos se declaran en `domain/ports/` y hablan **vocabulario del
  dominio**: devuelven entidades, no texto crudo ni respuestas de una API.
- **[obligatoria]** El adaptador es el **único** sitio que conoce el formato externo. Allí se
  traducen datos (`models` → `mappers` → entidad) y errores (`classify` → `Error`).
- **[obligatoria]** La traducción de errores **clasifica, no aplana**. Cada variante existe
  porque el consumidor reacciona distinto a ella.

### 4.1 Algoritmos puros van al dominio

**[obligatoria]** Si una función solo transforma datos —parsear un formato, construir una
estructura, validar una entrada, calcular un total— **vive en `domain/`**, aunque su entrada
provenga de un proceso o de la red.

Regla de desempate: **si toca proceso, red, disco, plataforma o framework → infraestructura;
si solo transforma datos → dominio.**

### 4.2 Adaptadores con estado o con *sinks*

**[recomendada]** Un adaptador puede guardar handles (vigilante de ficheros, conexión,
suscripción) tras mutabilidad interior. Lo que **no** puede es importar el framework.

Si el adaptador debe notificar algo, el **puerto recibe un sink** y el entrypoint le pasa la
implementación concreta. El adaptador no sabe quién reacciona.

- **[obligatoria]** Reemplazar el handle debe **detener** el anterior (evita suscripciones
  duplicadas).
- **[obligatoria]** Si el sistema externo emite eventos de **lectura** además de escritura,
  filtra los de acceso: reaccionar a "abrir" con comandos que vuelven a abrir crea un bucle.
- **[recomendada]** El adaptador expone `stop()` y no deja hilos/suscripciones huérfanas.

### 4.3 Puertos sin estado cuando se pueda

**[recomendada]** Pasá credenciales y configuración **como argumentos** en vez de guardarlas
en el adaptador. El puerto queda sin estado, el fake es trivial y el test no monta un ciclo
de vida.

## 5. Entrypoints y orquestación

**[obligatoria]** Un módulo **no** orquesta a otro. La orquestación multi-módulo vive en el
entrypoint.

Ejemplo genérico: una operación que captura datos con un módulo, construye una estructura
pura en el dominio, la persiste con un segundo módulo y aplica un efecto con un tercero. Los
tres se coordinan en el entrypoint; ningún módulo conoce a los otros.

| Forma | Cuándo | Cómo |
| --- | --- | --- |
| **Comando** (petición/respuesta) | proceso finito, se necesita el resultado | directo en el entrypoint |
| **Evento** (reacción) | proceso vivo, solo se notifica | declarado en el wiring, con id de correlación |
| **Servicio** (proceso vivo que contesta) | proceso vivo y hay que mandarle órdenes | dueño del ciclo de vida + rutas de control |

- **[recomendada]** Si la orquestación de un entrypoint crece y deja de ser *wiring*, muévela
  al módulo que **posee el resultado**, importando solo los puertos del otro.
- **[recomendada]** Si un entrypoint empieza a tener `if`s de negocio, es un caso de uso
  disfrazado.

## 6. Composition root

**[obligatoria]** El grafo se construye a mano y en **un solo sitio** por entrypoint: la
configuración, los adaptadores y los casos de uso.

```text
port = new Adapter(config)
usecases = { status: new GetStatus(port), execute: new Execute(port) }
```

- **[obligatoria]** Es el **único** sitio que importa `infrastructure`, y solo para instanciar.
- **[recomendada]** Agrupá los casos de uso por contexto. Un `Context` con 40 campos no es un
  problema de arquitectura: es que la superficie creció; agrupala por área.
- **[recomendada]** Cambiar real → fake debe ser cambiar una línea aquí.

## 7. Contrato de datos

- **[obligatoria]** Los formatos externos **no cruzan** al consumidor. Se convierten a
  entidades en el adaptador; la presentación nunca ve un DTO propietario.
- **[obligatoria]** Los DTO de la frontera se declaran **una vez por lado** y se cambian en un
  solo sitio. Si el contrato es entre lenguajes, generá los tipos si el coste es menor que
  mantenerlos.
- **[obligatoria]** Los errores cruzan con una **taxonomía** (un tipo con variantes), no con
  strings. La presentación los traduce a mensajes en **un único módulo**.

## 8. Pruebas

- **[obligatoria]** Los **fakes implementan el mismo puerto**, no mocks ad-hoc.
- **[recomendada]** **Fakes parciales**: si el puerto tiene quince métodos y el test usa dos,
  implementá los demás como "no usado" y dilo en el fake.
- **[obligatoria]** Los **algoritmos puros** se prueban con entradas canónicas, sin I/O.
- **[obligatoria]** Los **adaptadores** se prueban contra el sistema real que envuelven (o un
  doble fiel), no contra un mock que solo confirma que se llamó.
- **[obligatoria]** Un test o linter verifica las reglas de dependencia de §3.
- **[obligatoria]** Si el entrypoint tiene superficie operable, la app es **booteable por un
  test**: un comando la arranca con configuración inyectada por entorno, sin parchear módulos
  internos (`JOURNEYS.md`, `CONVENTIONS/e2e-web.md`). Si el test tiene que montar medio
  sistema a mano, el composition root está mal.
- **[obligatoria]** El **comportamiento observable** se verifica operando la app
  (`JOURNEYS.md`), no solo con tests que mapean datos a salida. Un test unitario no puede
  afirmar que el flujo funciona.
- **[recomendada]** Si un comportamiento depende de la red, dilo explícitamente en la
  verificación. No lo disfraces.

## 9. Checklist para un proyecto nuevo

1. **[obligatoria]** Elegir plataforma y **escribir el anexo**: dónde está el borde y qué es
   infraestructura. Sin esto, el resto no aplica.
2. Scaffold de carpetas según §2.
3. Crear el composition root único del entrypoint.
4. Añadir la verificación de dependencias **el primer día**, antes del segundo módulo.
5. Primera **rebanada vertical completa**: entidad → puerto → adaptador → caso de uso →
   entrypoint → salida observable.
6. Si hay UI, la app arranca con un **comando único y configuración inyectada** (booteable
   por un test) y existe el primer journey del flujo principal (`JOURNEYS.md`).
7. Fijar el contrato de datos: DTOs, tipos espejo o generados, y un único traductor de errores.
8. Escribir en el README la convención de idioma (prosa en español, código en inglés).
9. Documentar los errores de dominio como **taxonomía**, no como strings sueltos.
10. Cuando aparezca el primer evento del sistema, decidir el sink **antes** de implementar el
    adaptador.

## 10. Cuándo relajar la regla

**[recomendada]** La arquitectura existe para reducir decisiones, no para lucirse.

- No crees una capa, carpeta o puerto que hoy solo tendría una implementación y ninguna
  frontera real que aislar.
- No partas un caso de uso trivial en cinco ficheros.
- No añadas un campo a un DTO "por si acaso": cada campo es contrato.
- Si una regla te obliga a escribir más código del que protege, cambiala y **actualizá este
  documento**. La convención también se refactoriza.
- Excepción: los entrypoints y los adaptadores **sí** se escriben aunque hoy sean triviales,
  porque son los sitios donde crecerá el código.

## 11. Autoridad y evolución

Jerarquía de autoridad:

```text
reglas [obligatoria] (este documento)
  > criterios de aceptación de la slice (SLICING.md)
    > implementación
      > prosa (SRS, requirements, documentos)
```

El SRS expresa **intención viva**; no manda sobre los tests ni sobre los invariantes.

- Nuevo invariante o cambio de frontera → **ADR** + revisión.
- Cambio de `[recomendada]` → nota en la slice; si se repite, se promueve a obligatoria.
- Una slice **no** re-litiga la arquitectura: si no encaja, se detiene y se decide.
- Cada defecto escapado se convierte en un **check automatizado** nuevo.

## 12. Anexos

- `CONVENTIONS/` — perfiles por stack (obligatorio elegir uno).
- `JOURNEYS.md` — verificación del comportamiento: la app operada, no solo mapeada.
- `CONVENTIONS/e2e-web.md` — cómo se opera el producto en cada plataforma.
- `DESIGN.md` — contrato de diseño, tokens, unidades y accesibilidad.
- `FACTORY.md` — flujo, roles, rituales y ruteo por riesgo.
- `WORKFLOW.md` — el ritmo diario y los comandos.
- `SLICING.md` — cómo se corta y especifica una slice.
- `BRANCHING.md` — cómo se integra el trabajo.
- `QUALITY.md` — el contrato de verificación, cobertura y revisión.
- `ADR/` — decisiones estructurales.
