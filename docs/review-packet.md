# Paquete de revisión — <CARD-ID>

> Lo que recibe el humano no es el diff, es esta decisión. El diff se abre solo si hay
> escalada o si este paquete no alcanza.

## Intención

<Qué pedía la slice, en una o dos frases. Link a la tarjeta.>

## Cambio

- Ramas / PR: <...>
- Diff stat: <N archivos, +X/−Y>
- Módulos tocados: <...>
- Fronteras o invariantes afectados: <... o "ninguno">

## Verificación

- `check`: <verde / rojo> · `check --full`: <verde / rojo / no aplica> · sha `<...>`
- Tests: <N pasan, M fallan>
- Cobertura diff: lines `<...>` · branches `<...>`
- Cobertura global: `<...>` (ratchet: <subió / igual / bajó>)
- Superficie operada: `<...>` (journeys `<n>` / criterios de UI `<m>`)
- Mutation (si aplica): `<...>`
- Journeys: `<n>` pasan / `<m>` fallan · bundles de fallo: <links>
- Carril: <humano / muestreo / auto> · categoría: <...> (`docs/lanes.md`)
- Evidencia: <links a logs/artefactos>

## Operación del producto

<Qué se operó de verdad, más allá de correr los specs. Journeys ejecutados, exploratoria
realizada y qué se intentó romper. Si no se operó nada, decirlo: es el hallazgo.>

## Riesgo

<irreversible · sensible · cruza fronteras · deuda · ninguno>

## Desvíos de la slice

<Qué se hizo distinto de lo acordado y por qué. Si no hay, decirlo.>

## Lo que NO está cubierto

<Comportamiento sin test automático, red, concurrencia, usabilidad. Declararlo.>

## Bloqueos de permisos

<Operaciones que el verificador intentó y fueron denegadas por permisos. Si no hubo,
escribir "ninguno". No reintentar a ciegas ni buscar rodeos.>

## Decisión pedida

- [ ] Mergear (carril auto)
- [ ] Revisar <aspecto concreto> (carril muestreo)
- [ ] Rechazar por <motivo> (volver a `wip` con nota)
- [ ] Aprobar release / operación irreversible
