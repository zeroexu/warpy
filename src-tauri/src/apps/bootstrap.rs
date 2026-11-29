use std::sync::Arc;

use crate::modules::terminal::application::session_manager::TerminalService;
use crate::modules::terminal::domain::ports::{PtySpawner, SessionObserver};
use crate::modules::terminal::infrastructure::pty::portable_pty::PortablePtySpawner;

/// Composition root: único sitio que elige adaptadores concretos.
pub struct AppContext {
    pub terminal: Arc<TerminalService>,
}

pub fn build_context(observer: Arc<dyn SessionObserver>) -> AppContext {
    let spawner: Arc<dyn PtySpawner> = Arc::new(PortablePtySpawner);
    AppContext {
        terminal: Arc::new(TerminalService::new(spawner, observer)),
    }
}
