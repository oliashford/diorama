pub mod files;
pub mod git;
pub mod ipc;
pub mod session;

use tauri::Manager;

use ipc::commands::{self, AppState};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(AppState::new())
        .invoke_handler(tauri::generate_handler![
            commands::session_create,
            commands::session_cancel,
            commands::session_input,
            commands::workspace_set_root,
            commands::workspace_get_root,
            commands::workspace_load_saved,
            commands::git_status,
            commands::git_branch_list,
            commands::canvas_save_layout,
            commands::canvas_load_layout,
            commands::preferences_save,
            commands::preferences_load,
            commands::sessions_save,
            commands::sessions_load,
            commands::templates_save,
            commands::templates_load,
            commands::workspace_list_recent,
            commands::workspace_remove_recent,
            commands::session_has_active,
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            let state: tauri::State<AppState> = app.state();
            let project_root = state.project_root.clone();
            git::start_git_poller(handle.clone(), project_root.clone());
            files::start_file_watcher(handle, project_root);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
