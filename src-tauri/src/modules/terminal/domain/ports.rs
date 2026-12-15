use std::sync::Arc;

use super::entities::{SessionId, SessionState, SpawnSpec};
use super::errors::TerminalError;
use super::flow_control::FlowController;
use super::osc133::CommandBlock;

/// Destino de la salida del PTY. Lo implementa la capa de aplicación; el
/// adaptador de PTY no conoce sesiones ni eventos.
pub trait OutputSink: Send + Sync {
    fn output(&self, chunk: &[u8]);
    fn exited(&self, exit_code: Option<i32>);
}

/// Proceso PTY vivo. Solo operaciones de bajo nivel.
pub trait PtyProcess: Send + Sync {
    fn write(&self, data: &[u8]) -> Result<(), TerminalError>;
    fn resize(&self, cols: u16, rows: u16) -> Result<(), TerminalError>;
    fn kill(&self) -> Result<(), TerminalError>;
}

/// Puerto de creación de PTYs. El adaptador concreto vive en `infrastructure/`.
pub trait PtySpawner: Send + Sync {
    fn spawn(
        &self,
        spec: &SpawnSpec,
        sink: Arc<dyn OutputSink>,
        flow: Arc<FlowController>,
    ) -> Result<Box<dyn PtyProcess>, TerminalError>;
}

/// Salida hacia la UI (eventos). La implementación de Tauri vive en `apps/`.
pub trait SessionObserver: Send + Sync {
    fn output(&self, session_id: SessionId, data: &str);
    fn state(&self, session_id: SessionId, state: SessionState, exit_code: Option<i32>);
    /// Bloque de comando cerrado por OSC 133 D. Por defecto no hace nada: los observers que
    /// no consumen bloques (tests, stubs) siguen funcionando.
    fn block(&self, _session_id: SessionId, _block: &CommandBlock) {}
}
