Arrancá la próxima slice aprobada de este proyecto.

1. Leé `AGENTS.md` y activá el skill `software-factory`.
2. Rehidratá: `docs/estado.md`, `docs/cards/`, `git status` y `git log`.
3. Elegí la primera tarjeta con `Aprobada: sí` y sin rama abierta.
   Si no hay ninguna, mostrame las tarjetas con `Aprobada: no` y esperá. No inventes trabajo.
   Una tarjeta sin criterios verificables no está aprobada aunque diga que sí.
4. Creá la rama `slice/<CARD>-<slug>` desde `develop` actualizado.
5. Implementá SOLO los criterios de esa tarjeta. Nada de alcance extra.
6. Si la slice tiene superficie operable, escribí el journey de cada criterio de UI
   (`JOURNEYS.md`, `CONVENTIONS/e2e-web.md`):
   - derivado del **criterio**, nunca del código;
   - con oráculo O1 (postcondición observable);
   - selectores por rol y nombre, en `tests/selectors/`;
   - sin `sleep`, sin `retries`, con datos sembrados por el propio journey.
7. Corré `./scripts/check` hasta que esté verde. Arreglá la causa, no el test.
8. Corré `./scripts/check --full` si hay journeys. Si un journey falla, leé el bundle
   (`artifacts/journeys/`) antes de tocar nada: el bundle dice qué pasó, el test no.
9. Antes de entregar, operá el flujo como lo haría un usuario: intentá romperlo (doble
   submit, atrás, recarga, viewport angosto, datos vacíos). Todo lo que rompas, arreglalo o
   anotalo como defecto con repro. Una corrida exploratoria que no deja un check nuevo se
   perdió.
10. Actualizá `## Evidencia` (comando, resultado, sha, bundles) y `## Estado`.
11. Commiteá en la rama y entregá en `qa`. No marques `done`, no uses `--force`.
12. Reportá qué hiciste, la salida de `check` y `--full`, journeys (nuevos/corridos), archivos
    tocados, hallazgos de la exploratoria y próximo paso.

Si la slice pasa de 3 iteraciones o cruza una frontera, partila o convertila en spike
(`SLICING.md` §5). Si aparece una decisión estructural, escribí el ADR antes de seguir.

Si delegás a un subagente, prependé `docs/prompts/subagent-preamble.md` a su prompt: no tiene
permisos destructivos y debe reportar cualquier denegación en su resultado.
