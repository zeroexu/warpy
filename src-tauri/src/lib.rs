//! Composition root de warpy.
//!
//! La UI solo consume DTOs por IPC. Los módulos de dominio se agregan a medida que las
//! slices los necesiten; este archivo es el único lugar de wiring.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error al ejecutar warpy");
}
