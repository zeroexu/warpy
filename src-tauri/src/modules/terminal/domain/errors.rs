use std::fmt;

use super::entities::SessionId;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TerminalError {
    TooManySessions { max: usize },
    UnknownSession { session_id: SessionId },
    SpawnFailed { message: String },
    WriteFailed { message: String },
    ResizeFailed { message: String },
    CloseFailed { message: String },
    InvalidRequest { reason: String },
}

impl fmt::Display for TerminalError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::TooManySessions { max } => {
                write!(f, "se alcanzó el límite de {max} sesiones")
            }
            Self::UnknownSession { session_id } => {
                write!(f, "sesión desconocida: {session_id}")
            }
            Self::SpawnFailed { message } => write!(f, "no se pudo abrir el PTY: {message}"),
            Self::WriteFailed { message } => write!(f, "no se pudo escribir al PTY: {message}"),
            Self::ResizeFailed { message } => {
                write!(f, "no se pudo redimensionar el PTY: {message}")
            }
            Self::CloseFailed { message } => write!(f, "no se pudo cerrar el PTY: {message}"),
            Self::InvalidRequest { reason } => write!(f, "petición inválida: {reason}"),
        }
    }
}

impl std::error::Error for TerminalError {}
