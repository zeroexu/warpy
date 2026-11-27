# Carriles por categoría

> Registro del ratchet de autonomía (`FACTORY.md` §6.1). Una categoría de cambio arranca en
> `humano` y solo llega a `auto` acumulando evidencia. Cualquier escape la degrada.
>
> Esto se edita **solo** con evidencia; es un registro auditable, no una opinión.

## Escalones

| Escalón | Quién decide | Cuándo |
| --- | --- | --- |
| `humano` | humano revisa cada slice | estado inicial de toda categoría |
| `muestreo` | humano revisa una muestra | N slices verdes consecutivas, 0 escapes |
| `auto` | máquina, auditado | muestras aprobadas sin correcciones |

## Criterio de promoción

Una categoría sube un escalón al acumular **N slices consecutivas** con:

1. `check --full` verde;
2. verificador conforme;
3. 0 defectos escapados de esa categoría;
4. superficie operada sobre el umbral (`QUALITY.md` §3.3).

`N = <valor>` (definilo en el proyecto; por defecto 5).

## Criterio de degradación

Automático: un defecto escapado que caiga en la categoría baja un escalón y abre un journey
nuevo. Sin discusión, sin excepción, sin "era distinto".

## Tablero

| Categoría | Superficie | Escalón | Slices verdes | Escapes | Último cambio | Nota |
| --- | --- | --- | --- | --- | --- | --- |
| <ABM de entidad> | <pantalla> | humano | 0 | 0 | <fecha> | <...> |
| <validación de formulario> | <pantalla> | humano | 0 | 0 | <fecha> | <...> |
| <endpoint de lectura> | <API> | humano | 0 | 0 | <fecha> | <...> |

## Historial

| Fecha | Categoría | De | A | Motivo | Evidencia |
| --- | --- | --- | --- | --- | --- |
| <fecha> | <categoría> | — | humano | alta inicial | — |

## Reglas

- La categoría es **superficie + tipo de cambio**, no un diff individual.
- El ratchet mueve **revisión**, nunca permisos: lo que `AUTONOMY.md` marca `ask`/`deny`
  sigue siéndolo en cualquier carril.
- Un journey en cuarentena o un gate flaky congela las promociones de su categoría.
- Si nada se promueve en un mes, el problema es el gate, no el humano.
