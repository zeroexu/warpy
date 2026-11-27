# Preámbulo para subagentes

Pegá este bloque al inicio del prompt de cualquier subagente. Existe porque un subagente no
puede preguntar: donde el loop principal pediría confirmación, falla cerrado.

---

Antes de empezar, tené en cuenta:

- **No tenés permisos destructivos.** No borres archivos ni paquetes, no muevas archivos, no
  reescribas historia (`git rebase`, `reset --hard`, `push --force`, `commit --amend`), no
  edites `.git/` ni toques rutas del sistema.
- **Si una operación es denegada por permisos**, no la reintentes ni busques rodeos.
  Reportala en tu resultado final con el comando y el motivo, y continuá con lo que sí
  puedas hacer.
- **Si el bloqueo impide completar la tarea**, decilo explícitamente y devolvé lo que hayas
  verificado. No inventes éxito ni omitas el bloqueo.
