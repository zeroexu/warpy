use std::path::PathBuf;

use serde::Serialize;
use tauri::State;

use crate::apps::bootstrap::AppContext;
use crate::modules::terminal::domain::entities::{SessionId, SpawnSpec};
use crate::modules::terminal::domain::errors::TerminalError;

/// Taxonomía serializada del borde IPC (`CONVENTIONS/tauri.md` §3).
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "code", content = "detail", rename_all = "camelCase")]
pub enum CommandError {
    TooManySessions { max: usize },
    UnknownSession { session_id: SessionId },
    SpawnFailed { message: String },
    WriteFailed { message: String },
    ResizeFailed { message: String },
    CloseFailed { message: String },
    InvalidRequest { reason: String },
}

impl From<TerminalError> for CommandError {
    fn from(error: TerminalError) -> Self {
        match error {
            TerminalError::TooManySessions { max } => Self::TooManySessions { max },
            TerminalError::UnknownSession { session_id } => Self::UnknownSession { session_id },
            TerminalError::SpawnFailed { message } => Self::SpawnFailed { message },
            TerminalError::WriteFailed { message } => Self::WriteFailed { message },
            TerminalError::ResizeFailed { message } => Self::ResizeFailed { message },
            TerminalError::CloseFailed { message } => Self::CloseFailed { message },
            TerminalError::InvalidRequest { reason } => Self::InvalidRequest { reason },
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpawnResponse {
    pub session_id: SessionId,
}

fn validate_size(cols: u16, rows: u16) -> Result<(), CommandError> {
    if cols == 0 || rows == 0 {
        return Err(CommandError::InvalidRequest {
            reason: "cols y rows deben ser mayores que cero".into(),
        });
    }
    Ok(())
}

fn resolve_shell(shell: Option<String>) -> String {
    shell
        .filter(|value| !value.trim().is_empty())
        .or_else(|| std::env::var("SHELL").ok().filter(|value| !value.is_empty()))
        .unwrap_or_else(|| "/bin/sh".to_string())
}

fn resolve_cwd(cwd: Option<String>) -> Result<Option<PathBuf>, CommandError> {
    match cwd {
        None => Ok(None),
        Some(path) => {
            let path = PathBuf::from(path);
            if !path.is_dir() {
                return Err(CommandError::InvalidRequest {
                    reason: format!("el cwd no es un directorio: {}", path.display()),
                });
            }
            Ok(Some(path))
        }
    }
}

#[tauri::command]
pub fn terminal_spawn(
    state: State<'_, AppContext>,
    cwd: Option<String>,
    cols: u16,
    rows: u16,
    shell: Option<String>,
) -> Result<SpawnResponse, CommandError> {
    validate_size(cols, rows)?;
    let spec = SpawnSpec {
        shell: resolve_shell(shell),
        cwd: resolve_cwd(cwd)?,
        cols,
        rows,
    };
    let session_id = state.terminal.spawn(spec)?;
    Ok(SpawnResponse { session_id })
}

#[tauri::command]
pub fn terminal_write(
    state: State<'_, AppContext>,
    session_id: SessionId,
    data: String,
) -> Result<(), CommandError> {
    state.terminal.write(session_id, data.as_bytes())?;
    Ok(())
}

#[tauri::command]
pub fn terminal_resize(
    state: State<'_, AppContext>,
    session_id: SessionId,
    cols: u16,
    rows: u16,
) -> Result<(), CommandError> {
    validate_size(cols, rows)?;
    state.terminal.resize(session_id, cols, rows)?;
    Ok(())
}

#[tauri::command]
pub fn terminal_close(
    state: State<'_, AppContext>,
    session_id: SessionId,
) -> Result<(), CommandError> {
    state.terminal.close(session_id)?;
    Ok(())
}

#[tauri::command]
pub fn terminal_ack(
    state: State<'_, AppContext>,
    session_id: SessionId,
    bytes: usize,
) -> Result<(), CommandError> {
    state.terminal.ack(session_id, bytes)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn too_many_sessions_maps_to_command_error() {
        let error = CommandError::from(TerminalError::TooManySessions { max: 12 });
        assert_eq!(error, CommandError::TooManySessions { max: 12 });
    }

    #[test]
    fn invalid_size_is_rejected_at_the_edge() {
        assert_eq!(
            validate_size(0, 24),
            Err(CommandError::InvalidRequest {
                reason: "cols y rows deben ser mayores que cero".into()
            })
        );
        assert!(validate_size(80, 24).is_ok());
    }

    #[test]
    fn shell_falls_back_to_env_or_sh() {
        assert_eq!(resolve_shell(Some("  ".into())), resolve_shell(None));
        assert_eq!(resolve_shell(Some("/bin/zsh".into())), "/bin/zsh");
    }
}
