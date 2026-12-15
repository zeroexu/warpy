//! Contract test de OSC 133 (CARD-0003a, AC-4).
//!
//! Corre un shell guionizado que emite A/B/C/D (la integración de shell real queda como deuda
//! de distribución) y verifica que `echo hola` y `false` producen dos bloques con exit code
//! 0 y distinto de 0.

use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use warpy_lib::modules::terminal::application::session_manager::TerminalService;
use warpy_lib::modules::terminal::domain::entities::{SessionId, SessionState, SpawnSpec};
use warpy_lib::modules::terminal::domain::osc133::{BlockStatus, CommandBlock};
use warpy_lib::modules::terminal::domain::ports::SessionObserver;
use warpy_lib::modules::terminal::infrastructure::pty::portable_pty::PortablePtySpawner;

#[derive(Default)]
struct Recorder {
    output: Mutex<String>,
    blocks: Mutex<Vec<CommandBlock>>,
    states: Mutex<Vec<(SessionState, Option<i32>)>>,
}

impl Recorder {
    fn output_text(&self) -> String {
        self.output.lock().expect("lock de salida").clone()
    }

    fn blocks(&self) -> Vec<CommandBlock> {
        self.blocks.lock().expect("lock de bloques").clone()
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

    fn block(&self, _session_id: SessionId, block: &CommandBlock) {
        self.blocks
            .lock()
            .expect("lock de bloques")
            .push(block.clone());
    }
}

fn fixture_shell() -> String {
    format!(
        "{}/tests/fixtures/osc133_shell.sh",
        env!("CARGO_MANIFEST_DIR")
    )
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
        "timeout esperando condición; salida acumulada: {:?}; bloques: {:?}",
        recorder.output_text(),
        recorder.blocks()
    );
}

#[test]
fn osc133_contract_echo_and_false_produce_blocks_with_exit_codes() {
    let recorder = Arc::new(Recorder::default());
    let service = TerminalService::new(Arc::new(PortablePtySpawner), recorder.clone());

    let session_id = service
        .spawn(SpawnSpec {
            shell: fixture_shell(),
            cwd: None,
            cols: 80,
            rows: 24,
        })
        .expect("el shell guionizado abre en un PTY real");

    // El shell guionizado emite A/B antes de leer: escribir después del prompt evita que el
    // eco del TTY caiga en la fase de prompt.
    wait_until(
        || recorder.output_text().matches("133;B").count() >= 1,
        Duration::from_secs(10),
        &recorder,
    );

    service
        .write(session_id, b"echo hola\n")
        .expect("escribir echo hola");

    wait_until(
        || recorder.blocks().len() >= 1,
        Duration::from_secs(10),
        &recorder,
    );

    wait_until(
        || recorder.output_text().matches("133;B").count() >= 2,
        Duration::from_secs(10),
        &recorder,
    );

    service
        .write(session_id, b"false\n")
        .expect("escribir false");

    wait_until(
        || recorder.blocks().len() >= 2,
        Duration::from_secs(10),
        &recorder,
    );

    let blocks = recorder.blocks();
    assert_eq!(blocks.len(), 2, "dos comandos producen dos bloques");
    assert_eq!(blocks[0].command, "echo hola");
    assert_eq!(blocks[0].output, "hola\r\n");
    assert_eq!(blocks[0].exit_code, Some(0));
    assert_eq!(blocks[0].status(), BlockStatus::Succeeded);
    assert_eq!(blocks[1].command, "false");
    assert_eq!(blocks[1].output, "");
    assert_eq!(blocks[1].exit_code, Some(1));
    assert_eq!(blocks[1].status(), BlockStatus::Failed);

    service.close(session_id).expect("cerrar sesión");
}
