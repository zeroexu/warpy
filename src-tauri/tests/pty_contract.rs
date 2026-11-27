//! Contract test del PTY real (AC-1).
//!
//! Abre el shell del usuario con `TERM=xterm-256color`, escribe `echo hola`,
//! verifica la salida y que el proceso termine con código 0.

use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use warpy_lib::modules::terminal::application::session_manager::TerminalService;
use warpy_lib::modules::terminal::domain::entities::{SessionId, SessionState, SpawnSpec};
use warpy_lib::modules::terminal::domain::ports::SessionObserver;
use warpy_lib::modules::terminal::infrastructure::pty::portable_pty::PortablePtySpawner;

#[derive(Default)]
struct Recorder {
    output: Mutex<String>,
    states: Mutex<Vec<(SessionState, Option<i32>)>>,
}

impl Recorder {
    fn output_text(&self) -> String {
        self.output.lock().expect("lock de salida").clone()
    }

    fn final_exit_code(&self) -> Option<Option<i32>> {
        self.states
            .lock()
            .expect("lock de estados")
            .iter()
            .rev()
            .find(|(state, _)| *state != SessionState::Running)
            .map(|(_, code)| *code)
    }
}

impl SessionObserver for Recorder {
    fn output(&self, _session_id: SessionId, data: &str) {
        self.output.lock().expect("lock de salida").push_str(data);
    }

    fn state(&self, _session_id: SessionId, state: SessionState, exit_code: Option<i32>) {
        self.states
            .lock()
            .expect("lock de estados")
            .push((state, exit_code));
    }
}

fn resolve_shell() -> String {
    std::env::var("SHELL")
        .ok()
        .filter(|value| !value.trim().is_empty())
        .unwrap_or_else(|| "/bin/sh".to_string())
}

fn wait_until(mut condition: impl FnMut() -> bool, timeout: Duration, recorder: &Recorder) {
    let deadline = Instant::now() + timeout;
    while Instant::now() < deadline {
        if condition() {
            return;
        }
        std::thread::sleep(Duration::from_millis(20));
    }
    panic!(
        "timeout esperando condición; salida acumulada: {:?}",
        recorder.output_text()
    );
}

#[test]
fn spawn_echo_hola_and_exit_zero() {
    let recorder = Arc::new(Recorder::default());
    let service = TerminalService::new(Arc::new(PortablePtySpawner), recorder.clone());

    let session_id = service
        .spawn(SpawnSpec {
            shell: resolve_shell(),
            cwd: None,
            cols: 80,
            rows: 24,
        })
        .expect("el PTY abre con el shell del usuario");

    service
        .write(session_id, b"echo hola\n")
        .expect("escribir al PTY");

    wait_until(
        || recorder.output_text().contains("hola"),
        Duration::from_secs(10),
        &recorder,
    );

    service
        .write(session_id, b"exit 0\n")
        .expect("pedir salida con código 0");

    wait_until(
        || recorder.final_exit_code().is_some(),
        Duration::from_secs(10),
        &recorder,
    );

    assert_eq!(
        recorder.final_exit_code(),
        Some(Some(0)),
        "el shell debe reportar exit code 0; salida: {:?}",
        recorder.output_text()
    );
}
