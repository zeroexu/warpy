//! Composition root de warpy.
//!
//! La UI solo consume DTOs por IPC. Los módulos de dominio se agregan a medida que las
//! slices los necesiten; este archivo es el único lugar de wiring.

pub mod apps;
pub mod modules;

use std::sync::Arc;

use tauri::Manager;

use apps::bootstrap::build_context;
use apps::commands::{
    terminal_ack, terminal_close, terminal_resize, terminal_spawn, terminal_write,
};
use apps::events::TauriSessionObserver;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let observer = Arc::new(TauriSessionObserver::new(app.handle().clone()));
            app.manage(build_context(observer));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            terminal_spawn,
            terminal_write,
            terminal_resize,
            terminal_close,
            terminal_ack
        ])
        .run(tauri::generate_context!())
        .expect("error al ejecutar warpy");
}
