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

impl BlockPayload {
    fn from_block(session_id: SessionId, block: &CommandBlock) -> Self {
        Self {
            session_id,
            command: block.command.clone(),
            output: block.output.clone(),
            exit_code: block.exit_code,
            status: block.status(),
            truncated: block.truncated,
        }
    }
}

fn block_event_name(session_id: SessionId) -> String {
    format!("terminal://block/{session_id}")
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
        let _ = self.app.emit(
            &block_event_name(session_id),
            BlockPayload::from_block(session_id, block),
        );
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn block_event_name_and_payload_match_the_ipc_contract() {
        assert_eq!(block_event_name(7), "terminal://block/7");

        let block = CommandBlock {
            command: "echo hola".into(),
            output: "hola\r\n".into(),
            exit_code: Some(0),
            truncated: false,
        };
        let payload = serde_json::to_value(BlockPayload::from_block(7, &block))
            .expect("el payload de bloque serializa");
        assert_eq!(payload["sessionId"], 7);
        assert_eq!(payload["command"], "echo hola");
        assert_eq!(payload["output"], "hola\r\n");
        assert_eq!(payload["exitCode"], 0);
        assert_eq!(payload["status"], "succeeded");
        assert_eq!(payload["truncated"], false);

        let failed = CommandBlock {
            exit_code: None,
            ..block
        };
        let payload = serde_json::to_value(BlockPayload::from_block(1, &failed))
            .expect("el payload de bloque serializa");
        assert_eq!(payload["exitCode"], serde_json::Value::Null);
        assert_eq!(payload["status"], "unknown");
    }
}
