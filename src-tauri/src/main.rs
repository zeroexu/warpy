#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // ADR-0003: en release Linux el compositing de la webview sale del presupuesto de
    // memoria de ADR-0002; se desactiva antes de inicializar WebKit.
    #[cfg(all(target_os = "linux", not(debug_assertions)))]
    std::env::set_var("WEBKIT_DISABLE_COMPOSITING_MODE", "1");

    warpy_lib::run();
}
