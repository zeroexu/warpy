# Convención de stack — Tauri (Rust + TypeScript)

> Anexo de `ARCHITECTURE.md`. Aplica el esqueleto a una app de escritorio Tauri v2:
> **dónde está el borde** y cómo se materializa en Rust + TypeScript.

## 1. Reparto

**[obligatoria]** El **núcleo** (dominio, aplicación, puertos) vive en **Rust**, en
`src-tauri/`. La **presentación** es una app React + TypeScript que solo consume DTOs por IPC.

```text
React (TS) ──invoke(DTO)──▶ #[tauri::command] ──▶ caso de uso ──▶ puerto ──▶ adaptador
     ▲                                                                          │
     └────────────────────── DTO / CommandError ◀───────────────────────────────┘
```

Por qué el núcleo en Rust:

- controla procesos externos, streaming y sistema de ficheros;
- hay un único sitio autoritativo para el parseo y las reglas;
- el frontend se puede reescribir sin tocar el dominio.

## 2. Layout concreto

```text
src-tauri/src/
  shared/                      # value objects + funciones puras
  config/                      # AppConfig validada
  modules/
    <context>/
      domain/{entities,ports,errors}/ + <algoritmo>.rs
      application/use_cases/
      infrastructure/<adapter>/
  apps/
    commands.rs                # #[tauri::command] finos
    bootstrap.rs               # composition root
  main.rs
src/                           # React + TypeScript: solo presentación
  shared/                      # tipos DTO, traductor de errores
  features/
  app/
tests/                         # fakes + dependency_rules.rs
```

## 3. El borde (IPC)

- **[obligatoria]** Cada `#[tauri::command]` es un **entrypoint fino**: valida el DTO,
  llama a un caso de uso y traduce el error a `CommandError`.
- **[obligatoria]** Solo cruzan **DTOs**; el frontend no ve entidades internas ni rutas.
- **[obligatoria]** Los errores cruzan como **taxonomía serializada** (un enum con variantes),
  no como strings ni `anyhow` crudo.
- **[obligatoria]** La validación de entrada ocurre en el borde; el dominio asume datos ya
  válidos.
- **[recomendada]** Si el comando crece y deja de ser wiring, muévelo a un caso de uso.

## 4. Reglas de dependencia

**[obligatoria]** Se verifican en CI, no se confían.

- **Rust:** `tests/dependency_rules.rs` recorre los `use`/`mod` y falla si `domain/` importa
  infraestructura, un SDK externo o la plataforma.
- **TypeScript:** `dependency-cruiser` o `eslint-plugin-boundaries` prohíben que `features/`
  importe `@tauri-apps/api` fuera de un adaptador de IPC.

Tabla de `ARCHITECTURE.md` §3, con las raíces de §2.

## 5. Composition root

```rust
// src-tauri/src/apps/bootstrap.rs
pub fn build_context(cfg: AppConfig) -> AppContext {
    let client: Arc<dyn ExternalClient> = Arc::new(HttpClient::new(&cfg)?);
    let store: Arc<dyn RecordStore> = Arc::new(SqlStore::open(&cfg.db)?);
    let execute = ExecuteOperation::new(store, client);

    AppContext { config: cfg, execute }
}
```

- **[obligatoria]** Es el **único** sitio que importa `infrastructure`.
- **[recomendada]** Cambiar real → fake debe ser cambiar una línea aquí.

## 6. Pruebas

```bash
cd src-tauri && cargo test          # dominio + aplicación + reglas de dependencia
npx tsc --noEmit                    # tipos del frontend
npm run test                        # Vitest
npx vite build                      # build
```

- **Dominio/aplicación:** sin I/O, con fakes de los puertos.
- **Adaptadores:** contra el sistema real que envuelven o un doble fiel.
- **IPC:** un test por comando (entrada inválida, error tipado, camino feliz).

## 7. Checklist de arranque

1. `cargo test`, `tsc`, Vitest y build en CI desde el primer día.
2. Scaffold `src-tauri/src/{shared,config,modules,apps}` y `src/`.
3. `dependency_rules.rs` configurado **antes** del segundo módulo.
4. `apps/bootstrap.rs` como composition root único.
5. Primera rebanada vertical: entidad → puerto → adaptador → caso de uso → comando → pantalla.
6. Tipos DTO espejo entre Rust y TS (o generados) en un solo sitio.
7. `CommandError` con taxonomía y traducción en el frontend.

## 8. Gotchas

- **`blocking` en el hilo de UI.** Lo costoso va a un comando `async` o a un worker en Rust.
- **No pases entidades por IPC.** DTO explícito y versionado.
- **Secretos fuera del frontend.** El token vive en Rust; el JS nunca lo ve.
- **El `invoke` no es un ORM.** Si el comando empieza a tener lógica, es un caso de uso.
- **Valida el payload** antes de tocar el sistema de ficheros o un proceso.
- **No dejes handles huérfanos** (watchers, procesos, suscripciones) al cerrar ventanas.
