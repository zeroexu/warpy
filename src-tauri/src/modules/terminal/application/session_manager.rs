use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};

use crate::modules::terminal::domain::entities::{
    SessionId, SessionState, SpawnSpec, FLOW_HIGH_WATER_BYTES, FLOW_LOW_WATER_BYTES,
    MAX_SESSIONS, OUTPUT_RING_BYTES,
};
use crate::modules::terminal::domain::errors::TerminalError;
use crate::modules::terminal::domain::flow_control::{FlowController, RingBuffer};
use crate::modules::terminal::domain::osc133::{Osc133Event, Osc133Parser};
use crate::modules::terminal::domain::ports::{
    OutputSink, PtyProcess, PtySpawner, SessionObserver,
};

struct ManagedSession {
    process: Box<dyn PtyProcess>,
    #[allow(dead_code)]
    ring: Arc<Mutex<RingBuffer>>,
    flow: Arc<FlowController>,
}

/// Caso de uso central del contexto `terminal`: sesiones, límites y flow control.
pub struct TerminalService {
    spawner: Arc<dyn PtySpawner>,
    observer: Arc<dyn SessionObserver>,
    sessions: Mutex<HashMap<SessionId, ManagedSession>>,
    next_id: AtomicU64,
}

impl TerminalService {
    pub fn new(spawner: Arc<dyn PtySpawner>, observer: Arc<dyn SessionObserver>) -> Self {
        Self {
            spawner,
            observer,
            sessions: Mutex::new(HashMap::new()),
            next_id: AtomicU64::new(0),
        }
    }

    pub fn spawn(&self, spec: SpawnSpec) -> Result<SessionId, TerminalError> {
        let mut sessions = self.sessions.lock().expect("lock de sesiones");
        if sessions.len() >= MAX_SESSIONS {
            return Err(TerminalError::TooManySessions { max: MAX_SESSIONS });
        }

        let session_id = self.next_id.fetch_add(1, Ordering::SeqCst) + 1;
        let flow = Arc::new(FlowController::new(
            FLOW_HIGH_WATER_BYTES,
            FLOW_LOW_WATER_BYTES,
        ));
        let ring = Arc::new(Mutex::new(RingBuffer::new(OUTPUT_RING_BYTES)));
        let sink = Arc::new(ServiceSink {
            session_id,
            ring: Arc::clone(&ring),
            flow: Arc::clone(&flow),
            observer: Arc::clone(&self.observer),
            parser: Mutex::new(Osc133Parser::new()),
        });

        let process = self.spawner.spawn(&spec, sink, Arc::clone(&flow))?;
        sessions.insert(
            session_id,
            ManagedSession {
                process,
                ring,
                flow,
            },
        );
        self.observer
            .state(session_id, SessionState::Running, None);
        Ok(session_id)
    }

    pub fn write(&self, session_id: SessionId, data: &[u8]) -> Result<(), TerminalError> {
        let sessions = self.sessions.lock().expect("lock de sesiones");
        let session = sessions
            .get(&session_id)
            .ok_or(TerminalError::UnknownSession { session_id })?;
        session.process.write(data)
    }

    pub fn resize(
        &self,
        session_id: SessionId,
        cols: u16,
        rows: u16,
    ) -> Result<(), TerminalError> {
        let sessions = self.sessions.lock().expect("lock de sesiones");
        let session = sessions
            .get(&session_id)
            .ok_or(TerminalError::UnknownSession { session_id })?;
        session.process.resize(cols, rows)
    }

    pub fn close(&self, session_id: SessionId) -> Result<(), TerminalError> {
        let session = {
            let mut sessions = self.sessions.lock().expect("lock de sesiones");
            sessions
                .remove(&session_id)
                .ok_or(TerminalError::UnknownSession { session_id })?
        };
        session.process.kill()
    }

    /// Confirma consumo de la UI y reanuda la lectura si el backlog bajó.
    pub fn ack(&self, session_id: SessionId, bytes: usize) -> Result<(), TerminalError> {
        let sessions = self.sessions.lock().expect("lock de sesiones");
        let session = sessions
            .get(&session_id)
            .ok_or(TerminalError::UnknownSession { session_id })?;
        if session.flow.ack(bytes) {
            session.flow.resume();
        }
        Ok(())
    }
}

struct ServiceSink {
    session_id: SessionId,
    ring: Arc<Mutex<RingBuffer>>,
    flow: Arc<FlowController>,
    observer: Arc<dyn SessionObserver>,
    parser: Mutex<Osc133Parser>,
}

impl ServiceSink {
    fn forward_blocks(&self, events: Vec<Osc133Event>) {
        for event in events {
            if let Osc133Event::Block(block) = event {
                self.observer.block(self.session_id, &block);
            }
        }
    }
}

impl OutputSink for ServiceSink {
    fn output(&self, chunk: &[u8]) {
        if let Ok(mut ring) = self.ring.lock() {
            ring.push(chunk);
        }
        if self.flow.record_output(chunk.len()) {
            self.flow.pause();
        }
        self.observer
            .output(self.session_id, &String::from_utf8_lossy(chunk));
        let events = match self.parser.lock() {
            Ok(mut parser) => parser.push(chunk),
            Err(_) => return,
        };
        self.forward_blocks(events);
    }

    fn exited(&self, exit_code: Option<i32>) {
        let events = match self.parser.lock() {
            Ok(mut parser) => parser.finish_with(exit_code),
            Err(_) => Vec::new(),
        };
        self.forward_blocks(events);
        let state = match exit_code {
            Some(0) => SessionState::Done,
            _ => SessionState::Error,
        };
        self.observer.state(self.session_id, state, exit_code);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::modules::terminal::domain::entities::SpawnSpec;

    struct StubProcess;

    impl PtyProcess for StubProcess {
        fn write(&self, _data: &[u8]) -> Result<(), TerminalError> {
            Ok(())
        }
        fn resize(&self, _cols: u16, _rows: u16) -> Result<(), TerminalError> {
            Ok(())
        }
        fn kill(&self) -> Result<(), TerminalError> {
            Ok(())
        }
    }

    struct StubSpawner;

    impl PtySpawner for StubSpawner {
        fn spawn(
            &self,
            _spec: &SpawnSpec,
            _sink: Arc<dyn OutputSink>,
            _flow: Arc<FlowController>,
        ) -> Result<Box<dyn PtyProcess>, TerminalError> {
            Ok(Box::new(StubProcess))
        }
    }

    struct NullObserver;

    impl SessionObserver for NullObserver {
        fn output(&self, _session_id: SessionId, _data: &str) {}
        fn state(&self, _session_id: SessionId, _state: SessionState, _exit_code: Option<i32>) {}
    }

    fn service() -> TerminalService {
        TerminalService::new(Arc::new(StubSpawner), Arc::new(NullObserver))
    }

    fn spec() -> SpawnSpec {
        SpawnSpec {
            shell: "/bin/sh".into(),
            cwd: None,
            cols: 80,
            rows: 24,
        }
    }

    #[test]
    fn rejects_session_13_with_too_many_sessions() {
        assert_eq!(MAX_SESSIONS, 12);
        let service = service();
        for _ in 0..12 {
            service.spawn(spec()).expect("las primeras 12 sesiones abren");
        }
        let error = service.spawn(spec()).expect_err("la sesión 13 debe fallar");
        assert_eq!(error, TerminalError::TooManySessions { max: 12 });
    }

    #[test]
    fn closing_a_session_frees_a_slot() {
        let service = service();
        let first = service.spawn(spec()).expect("abre");
        for _ in 1..MAX_SESSIONS {
            service.spawn(spec()).expect("abre");
        }
        service.close(first).expect("cierra");
        service.spawn(spec()).expect("el slot liberado se reutiliza");
    }

    #[test]
    fn unknown_session_is_reported() {
        let service = service();
        let error = service.write(99, b"x").expect_err("sesión inexistente");
        assert_eq!(error, TerminalError::UnknownSession { session_id: 99 });
    }
}
