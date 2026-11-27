# Software Factory — boilerplate

Estructura mínima para arrancar un proyecto con **slicing vertical**, **branching
síncrono** y **SDD orgánico**. Es un punto de partida, no un framework: se copia, se
reemplazan los placeholders y se itera.

## Capas

| Archivo | Responde | Cambia |
| --- | --- | --- |
| `FACTORY.md` | cómo circula el trabajo, quién decide y qué se mide | rara vez |
| `WORKFLOW.md` | el ritmo diario: hito → slice → verificación | rara vez |
| `AUTONOMY.md` | yolo acotado: qué corre solo y qué pide confirmación | rara vez |
| `ARCHITECTURE.md` | qué es el sistema y qué no se negocia | poco, por ADR |
| `DESIGN.md` | sistema de diseño: tokens, unidades, temas y a11y | poco, por ADR |
| `CONVENTIONS/` | cómo se organiza el código en cada stack | al adoptar un stack |
| `SLICING.md` | cómo se corta y se especifica una unidad de trabajo | rara vez |
| `JOURNEYS.md` | cómo se verifica que el producto **funciona al operarlo** | rara vez |
| `BRANCHING.md` | cómo se integra el trabajo | rara vez |
| `QUALITY.md` | cómo se decide que algo está bien sin revisarlo todo | rara vez |
| `templates/` | piezas listas para copiar o ejecutar: tarjeta, check, UI, paquete, bootstrap, skill | al instanciar |
| `ADR/` | por qué se tomó cada decisión estructural | append-only |
| `cards/` (opcional) | estado durable por slice | por slice |

## Perfiles incluidos

- `CONVENTIONS/python-backend.md`
- `CONVENTIONS/tauri.md`
- `CONVENTIONS/react-native.md`
- `CONVENTIONS/ui-web.md`, `ui-flutter.md`, `ui-kmp.md`
- `CONVENTIONS/e2e-web.md`
- `CONVENTIONS/i18n-web.md`

## Cómo usarlo

1. Ejecutá el scaffold desde este repo:

   ```sh
   ./templates/bootstrap.sh <nombre> tauri[,tauri...] [destino]
   ```

   Copia el núcleo, elige el perfil de `CONVENTIONS/`, copia los operativos, resuelve los
   `<placeholders>` y deja `main` con el commit semilla y `develop` como rama de trabajo.
   `web` es un alias de `ui-web,e2e-web,i18n-web`; también hay `flutter`, `kmp`, `python`,
   `rn` y `tauri`. Ver `./templates/bootstrap.sh --help`.

2. Ajustá `scripts/check` con los comandos reales del stack (`docs/check.md`).
3. Si hay superficie operable, completá `playwright.config.ts` y el CI, y escribí el primer
   journey del flujo que hoy revisás a mano.
4. Escribí el primer ADR: stack, contexto y restricciones.
5. Verificá `./scripts/check` y `./scripts/check --full`.
6. Opcional: activá el tablero Kanban para recuperación de contexto y estado por slice.

Para usar el comando desde cualquier directorio, copiá `templates/commands/bootstrap.md` a
`~/.commandcode/commands/bootstrap.md`, reemplazá `<FACTORY_REPO>` por la ruta de este repo y
usá `/bootstrap <nombre> tauri`. El comando solo invoca `templates/bootstrap.sh`.

## Regla de oro

```
reglas [obligatoria] (ARCHITECTURE)
  > criterios de aceptación de la slice (SLICING)
    > implementación
      > prosa (SRS, documentos)
```

El SRS es una fuente de intención viva; no manda sobre los tests. Si el documento y el
código discrepan, se decide cuál está equivocado y se corrige ese.

## Qué NO es este repo

- No es un SRS ni un backlog.
- No es una plantilla de código: es el contrato de proceso y estructura.
- No obliga a usar el tablero: el tablero es una herramienta opcional de durabilidad.

## Material de origen

Los documentos previos a la sanitización quedaron en `docs/_source/` como referencia. No
son canónicos: la versión vigente es la de la raíz y `CONVENTIONS/`.
