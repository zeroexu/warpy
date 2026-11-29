use serde::Serialize;
use tauri::AppHandle;
use tauri::Emitter;

use crate::modules::terminal::domain::entities::{SessionId, SessionState};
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
}
