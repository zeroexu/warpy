use serde::Serialize;
use tauri::AppHandle;
use tauri::Emitter;

use crate::modules::terminal::domain::entities::{SessionId, SessionState};
use crate::modules::terminal::domain::osc133::{BlockStatus, CommandBlock};
use crate::modules::terminal::domain::ports::SessionObserver;

/// Traduce la salida del núcleo a eventos de Tauri.
pub struct TauriSessionObserver {
    app: AppHandle,
}

impl TauriSessionObserver {
    pub fn new(app: AppHandle) -> Self {
        Self { app }
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct OutputPayload {
    session_id: SessionId,
    data: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct StatePayload {
    session_id: SessionId,
    state: SessionState,
    exit_code: Option<i32>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct BlockPayload {
    session_id: SessionId,
    command: String,
    output: String,
    exit_code: Option<i32>,
    status: BlockStatus,
    truncated: bool,
}

impl SessionObserver for TauriSessionObserver {
    fn output(&self, session_id: SessionId, data: &str) {
        let event = format!("terminal://output/{session_id}");
        let _ = self.app.emit(
            &event,
            OutputPayload {
                session_id,
                data: data.to_owned(),
            },
        );
    }

    fn state(&self, session_id: SessionId, state: SessionState, exit_code: Option<i32>) {
        let event = format!("terminal://state/{session_id}");
        let _ = self.app.emit(
            &event,
            StatePayload {
                session_id,
                state,
                exit_code,
            },
        );
    }

    fn block(&self, session_id: SessionId, block: &CommandBlock) {
        let event = format!("terminal://block/{session_id}");
        let _ = self.app.emit(
            &event,
            BlockPayload {
                session_id,
                command: block.command.clone(),
                output: block.output.clone(),
                exit_code: block.exit_code,
                status: block.status(),
                truncated: block.truncated,
            },
        );
    }
}
