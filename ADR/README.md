# Registro de decisiones de arquitectura (ADR)

Un ADR registra **una decisión estructural**, su contexto y sus consecuencias. No registra
features ni tareas: eso vive en las slices.

## Cuándo escribir un ADR

- Se crea, cambia o elimina un **invariante**.
- Cambia una **frontera** entre módulos o un **contrato** público.
- Se elige un **stack**, una dependencia estructural o un mecanismo de persistencia.
- Se acepta una **deuda** o una desviación permanente de un `[DEFAULT]`.
- Se reemplaza una decisión anterior.

Si la decisión se puede revertir en una slice sin afectar a otros, **no** lleva ADR.

## Formato

- Archivo: `ADR/NNNN-<slug>.md`, numeración secuencial de cuatro dígitos.
- Título: `# ADR-NNNN: <decisión en una frase>`.
- Estado: `propuesto`, `aceptado`, `rechazado`, `reemplazado por ADR-NNNN`.
- Un ADR aceptado no se edita para cambiar la decisión: se escribe uno nuevo que lo
  reemplaza y se actualiza el estado del anterior.

Plantilla: `ADR/0000-template.md`.

## Reglas

- **Una decisión por ADR.** Si el título necesita "y", son dos.
- La decisión se escribe **antes** de implementarla, no después.
- Las consecuencias negativas se escriben explícitamente. Un ADR sin costos es propaganda.
- Cada ADR debe indicar **cómo se verifica** la decisión (test, linter, revisión).
- Los invariantes de `ARCHITECTURE.md` apuntan al ADR que los originó.

## Índice

| ADR | Título | Estado |
| --- | --- | --- |
| 0001 | Tauri 2 + React para un terminal con editor y RAM acotada | aceptado |
| 0002 | Local-first, sin telemetría en v1 y presupuesto de memoria verificable | aceptado |
| 0003 | Desactivar el compositing de la webview en release en Linux | aceptado |
| 0004 | La sesión pertenece al pane; las pestañas quedan montadas | aceptado |
| 0005 | Los panes se renderizan como lista estable, no como árbol de componentes | aceptado |
