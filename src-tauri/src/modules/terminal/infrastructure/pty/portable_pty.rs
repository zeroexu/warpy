use std::io::{Read, Write};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use portable_pty::{native_pty_system, Child, CommandBuilder, MasterPty, PtySize};

use crate::modules::terminal::domain::entities::SpawnSpec;
use crate::modules::terminal::domain::errors::TerminalError;
use crate::modules::terminal::domain::flow_control::FlowController;
use crate::modules::terminal::domain::ports::{OutputSink, PtyProcess, PtySpawner};

/// Adaptador real sobre `portable-pty`.
pub struct PortablePtySpawner;

impl PtySpawner for PortablePtySpawner {
    fn spawn(
        &self,
        spec: &SpawnSpec,
        sink: Arc<dyn OutputSink>,
        flow: Arc<FlowController>,
    ) -> Result<Box<dyn PtyProcess>, TerminalError> {
        let pair = native_pty_system()
            .openpty(PtySize {
                rows: spec.rows,
                cols: spec.cols,
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(|error| TerminalError::SpawnFailed {
                message: error.to_string(),
            })?;

        let mut command = CommandBuilder::new(&spec.shell);
        command.env("TERM", "xterm-256color");
        if let Some(cwd) = &spec.cwd {
            command.cwd(cwd);
        }

        let child = pair
            .slave
            .spawn_command(command)
            .map_err(|error| TerminalError::SpawnFailed {
                message: error.to_string(),
            })?;
        drop(pair.slave);

        let mut reader = pair
            .master
            .try_clone_reader()
            .map_err(|error| TerminalError::SpawnFailed {
                message: error.to_string(),
            })?;
        let writer = pair
            .master
            .take_writer()
            .map_err(|error| TerminalError::SpawnFailed {
                message: error.to_string(),
            })?;
        let master = pair.master;
        let child = Arc::new(Mutex::new(child));

        {
            let sink = Arc::clone(&sink);
            let flow = Arc::clone(&flow);
            let child = Arc::clone(&child);
            std::thread::spawn(move || {
                let mut buffer = [0u8; 16 * 1024];
                loop {
                    flow.wait_while_paused();
                    match reader.read(&mut buffer) {
                        Ok(0) => break,
                        Ok(read) => sink.output(&buffer[..read]),
                        Err(_) => break,
                    }
                }
                let exit_code = wait_exit_code(&child);
                sink.exited(exit_code);
            });
        }

        Ok(Box::new(PortablePtyProcess {
            writer: Mutex::new(writer),
            master: Mutex::new(master),
            child,
        }))
    }
}

struct PortablePtyProcess {
    writer: Mutex<Box<dyn Write + Send>>,
    master: Mutex<Box<dyn MasterPty + Send>>,
    child: Arc<Mutex<Box<dyn Child + Send + Sync>>>,
}

impl PtyProcess for PortablePtyProcess {
    fn write(&self, data: &[u8]) -> Result<(), TerminalError> {
        let mut writer = self.writer.lock().expect("lock del writer del PTY");
        writer
            .write_all(data)
            .and_then(|()| writer.flush())
            .map_err(|error| TerminalError::WriteFailed {
                message: error.to_string(),
            })
    }

    fn resize(&self, cols: u16, rows: u16) -> Result<(), TerminalError> {
        let master = self.master.lock().expect("lock del master del PTY");
        master
            .resize(PtySize {
                rows,
                cols,
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(|error| TerminalError::ResizeFailed {
                message: error.to_string(),
            })
    }

    fn kill(&self) -> Result<(), TerminalError> {
        let mut child = self.child.lock().expect("lock del hijo del PTY");
        child.kill().map_err(|error| TerminalError::CloseFailed {
            message: error.to_string(),
        })
    }
}

fn wait_exit_code(child: &Arc<Mutex<Box<dyn Child + Send + Sync>>>) -> Option<i32> {
    for _ in 0..200 {
        {
            let mut child = child.lock().expect("lock del hijo del PTY");
            match child.try_wait() {
                Ok(Some(status)) => return Some(status.exit_code() as i32),
                Ok(None) => {}
                Err(_) => return None,
            }
        }
        std::thread::sleep(Duration::from_millis(10));
    }
    None
}
