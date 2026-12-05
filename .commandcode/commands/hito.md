Definí el siguiente hito: $ARGUMENTS

No implementes nada todavía. Hacé intake.

1. Leé FACTORY.md, SLICING.md, ARCHITECTURE.md y el perfil de CONVENTIONS/.
2. Descomponé el hito en slices verticales pequeñas, ordenadas por riesgo.
3. Para cada slice, creá `docs/cards/CARD-XXXX-<slug>.md` usando `docs/card.md`.
   Incluí hipótesis, alcance, fuera de alcance, criterios de aceptación verificables,
   incógnitas, riesgo, estimación y una sección `## Estado` vacía.
   Cada tarjeta nace con `Slice: propuesta · Aprobada: no`.
4. Marcá cuáles son MVP y cuáles posteriores.
5. Actualizá `docs/estado.md` con el hito, el orden propuesto y el próximo paso.
6. Corré `./scripts/criteria-review <CARD>` en cada tarjeta (`docs/criteria-review.md`). Es
   advisory: te avisa qué criterios no son verificables en el nivel que declaran. Corregí los
   que tengan razón antes de pedir aprobación.
7. Mostrame las tarjetas y pedime aprobación de los criterios.

Reglas:

- Una slice = un resultado observable de punta a punta.
- Si un criterio no se puede convertir en test o comando, movelo a Incógnitas.
- Si una slice no entra en una sesión, partila.
- No escribas código, no crees ramas y no muevas nada a done.
