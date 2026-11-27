use std::path::PathBuf;

use serde::Serialize;

pub type SessionId = u64;

/// Límite de sesiones simultáneas (`ARCHITECTURE.md` §8).
pub const MAX_SESSIONS: usize = 12;

/// Capacidad del ring buffer por sesión: 2 MiB.
pub const OUTPUT_RING_BYTES: usize = 2 * 1024 * 1024;

/// Backlog que dispara la pausa del lector.
pub const FLOW_HIGH_WATER_BYTES: usize = 512 * 1024;

/// Backlog por debajo del cual se reanuda la lectura.
pub const FLOW_LOW_WATER_BYTES: usize = 128 * 1024;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum SessionState {
    Running,
    Done,
    Error,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SpawnSpec {
    pub shell: String,
    pub cwd: Option<PathBuf>,
    pub cols: u16,
    pub rows: u16,
}
