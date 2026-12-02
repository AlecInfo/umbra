mod sso;
mod tailscale;
mod update;

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .manage(sso::SsoState::default())
        .invoke_handler(tauri::generate_handler![
            tailscale::tailscale_status,
            tailscale::tailscale_join,
            tailscale::tailscale_set_exit_node,
            tailscale::tailscale_clear_exit_node,
            update::app_check_update,
            update::app_install_update,
            sso::sso_listen,
            sso::sso_wait,
            sso::sso_cancel,
        ])
        .run(tauri::generate_context!())
        .expect("error while running UMBRA");
}
