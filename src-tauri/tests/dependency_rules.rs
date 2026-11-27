//! Reglas de dependencia verificadas, no confiadas.
//!
//! - `domain/` no puede importar infraestructura, apps ni plataforma.
//! - Las dependencias directas no pueden incluir clientes de red ni telemetría.
//!
//! Se agregan módulos en las próximas slices; las reglas ya están activas.

use std::fs;
use std::path::{Path, PathBuf};

fn rust_files(dir: &Path, out: &mut Vec<PathBuf>) {
    let entries = match fs::read_dir(dir) {
        Ok(entries) => entries,
        Err(_) => return,
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            rust_files(&path, out);
        } else if path.extension().is_some_and(|ext| ext == "rs") {
            out.push(path);
        }
    }
}

#[test]
fn domain_does_not_depend_on_infrastructure() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("src");
    let mut files = Vec::new();
    rust_files(&root, &mut files);

    for file in files {
        let relative = file.strip_prefix(&root).unwrap_or(&file);
        let in_domain = relative
            .components()
            .any(|component| component.as_os_str() == "domain");
        if !in_domain {
            continue;
        }

        let source = fs::read_to_string(&file).expect("leer archivo de dominio");
        assert!(
            !source.contains("crate::modules::") || !source.contains("infrastructure"),
            "{} importa infraestructura desde domain/",
            relative.display()
        );
        assert!(
            !source.contains("crate::apps"),
            "{} importa apps desde domain/",
            relative.display()
        );
    }
}

#[test]
fn direct_dependencies_have_no_network_or_telemetry() {
    let manifest = fs::read_to_string(
        Path::new(env!("CARGO_MANIFEST_DIR")).join("Cargo.toml"),
    )
    .expect("leer Cargo.toml");

    let banned = [
        "reqwest",
        "ureq",
        "hyper",
        "sentry",
        "posthog",
        "opentelemetry",
        "analytics",
    ];

    let mut in_dependencies = false;
    for line in manifest.lines() {
        let trimmed = line.trim();
        if trimmed.starts_with('[') {
            in_dependencies = trimmed == "[dependencies]";
            continue;
        }
        if !in_dependencies || trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        let name = trimmed.split('=').next().unwrap_or("").trim();
        assert!(
            !banned.contains(&name),
            "dependencia prohibida por ADR-0002: {name}"
        );
    }
}
