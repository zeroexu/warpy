Verificá la slice $ARGUMENTS como verificador independiente.

No implementaste esta slice. No confíes en el autor.
No tenés permisos destructivos: no borres, no muevas, no reescribas historia ni toques el
sistema. Si una operación es denegada, anotala en `## Bloqueos de permisos` del paquete.

1. Leé `docs/prompts/verifier.md` y cumplilo al pie de la letra.
2. Leé la tarjeta (incluida `## Journeys`), el diff de la rama contra `develop` y la salida
   de `./scripts/check` y `./scripts/check --full` en un checkout limpio (no el working tree
   del autor).
3. Si hay superficie operable, **operá el producto**: corré los journeys y ejecutá el camino
   del criterio en la app real. Leer el diff no es verificar. Después intentá romper el flujo
   (exploratoria): doble submit, atrás, recarga a mitad de camino, viewport angosto, idioma
   cambiado, datos vacíos.
4. Buscá fallos: criterios incumplidos, journeys que afirman algo distinto del criterio,
   tests débiles, aserciones debilitadas, cobertura, superficie operada, bordes, manejo de
   errores, reglas de arquitectura, seguridad y alcance extra.
5. Completá `docs/review-packet.md` con evidencia real, incluida la sección
   `## Operación del producto` y el carril (`docs/lanes.md`).
6. Decidí: mergear, revisar o rechazar. Si rechazás, citá archivo y línea, el repro del
   defecto y el journey que lo habría atrapado.
7. Si el veredicto es mergear y la categoría corresponde, registrá el resultado en
   `docs/lanes.md`: cuenta para la promoción o, si hubo escape, degradala.
8. No edites código, no muevas a `done`, no uses `--force`.

Si no podés verificar algo, decilo explícitamente. No lo des por bueno.
