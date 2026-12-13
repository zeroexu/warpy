Abrí el cockpit de la fábrica superpuesto a un proyecto bootstrapeado.

Proyecto: ${1:-.}
Puerto del overlay: ${2:-8787}
Puerto de la app: ${3:-1420}
Tarjeta (opcional): ${4:-}
Repo de la fábrica: ~/Github/software-factory

El cockpit es un overlay de desarrollo: lee el estado real del proyecto
(`docs/estado.md`, `docs/cards/`, `docs/lanes.md`, `docs/roadmap.md`, `coverage/`,
`artifacts/journeys/`, `artifacts/verify/`) y se monta sobre la app. No modifica el proyecto.

1. Corré en background, desde cualquier directorio:

   ~/Github/software-factory/design/cockpit/cockpit.sh "${1:-.}" "${2:-8787}" "${3:-1420}"
   # si hay cuarto argumento, agregá al final: --card "$4"

2. Esperá a que `http://localhost:${2:-8787}/state.json` responda. Si no responde,
   leé la salida del script y reportá el error. No inventes un estado.
3. Mostrame las URLs (overlay, cockpit completo y app) y el snippet de inyección
   tal como los imprime el script.
4. Si tenés navegador y el usuario quiere verlo abierto, abrí la app, inyectá el
   snippet y sacá una captura. No cierres el navegador del usuario.
5. Al terminar, apagá los procesos que levantaste.

Recorte por tarjeta (para definir o retomar): pasá la tarjeta como cuarto argumento.

   ~/Github/software-factory/design/cockpit/cockpit.sh "${1:-.}" "${2:-8787}" "${3:-1420}" --card <tarjeta>

Lee `## Modelo → Contextos:` o, si falta, rutas `modules/<contexto>/` en la tarjeta.
`--focus <contexto,...>` recorta sin tarjeta. Si no hay coincidencias, avisa y muestra
la arquitectura completa.

Reglas:

- Si el proyecto no tiene `docs/estado.md`, el estado de fábrica queda vacío; la
  arquitectura se lee igual. Decilo.
- El overlay muestra como desconocido lo que no puede inferir (límite de wip, N del
  ratchet, sha del gate). No lo completes a mano.
- No edites el proyecto destino ni su `docs/`. El cockpit solo lee.
- Si el puerto está ocupado o el proyecto ya tiene dev server, el script lo reusa en
  vez de duplicarlo.
