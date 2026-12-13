Definí el siguiente hito: $ARGUMENTS

No implementes nada todavía. Hacé intake.

1. Leé FACTORY.md, SLICING.md, ARCHITECTURE.md y el perfil de CONVENTIONS/.
2. Descomponé el hito en slices verticales pequeñas, ordenadas por riesgo.
3. Para cada slice, creá `docs/cards/CARD-XXXX-<slug>.md` usando `docs/card.md`.
   Incluí hipótesis, alcance, fuera de alcance, criterios de aceptación verificables,
   incógnitas, riesgo, estimación y una sección `## Estado` vacía.
   Cada tarjeta nace con `Slice: propuesta · Aprobada: no`.
   Si la slice crea o cambia un proceso, un endpoint o la navegación, agregá también
   `## Modelo` (contextos, reusa, flujo, API, navegación y un boceto Mermaid). Si no aplica,
   omitilo y decilo.
4. Marcá cuáles son MVP y cuáles posteriores.
5. Actualizá `docs/estado.md` con el hito, el orden propuesto y el próximo paso.
6. Corré `./scripts/criteria-review <CARD>` en cada tarjeta (`docs/criteria-review.md`). Es
   advisory: te avisa qué criterios no son verificables en el nivel que declaran. Corregí los
   que tengan razón antes de pedir aprobación.
7. Antes de pedir aprobación, mostrame cada tarjeta con su `## Modelo`. Abrí el recorte de
   cada tarjeta con `/cockpit . 8787 1420 --card docs/cards/<CARD>.md`. Si el cockpit no
   arranca, mostrá el modelo en texto y decí que el recorte visual no está disponible. No
   inventes un diagrama.
8. Mostrame las tarjetas y pedime aprobación de los criterios.

Reglas:

- Una slice = un resultado observable de punta a punta.
- Si un criterio no se puede convertir en test o comando, movelo a Incógnitas.
- Si una slice no entra en una sesión, partila.
- El `## Modelo` es advisory: no reemplaza criterios ni journeys. Si el boceto revela una
  decisión estructural, escribí el ADR antes de pedir aprobación.
- No escribas código, no crees ramas y no muevas nada a done.
