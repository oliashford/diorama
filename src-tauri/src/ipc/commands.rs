use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

use tauri::Manager;
use tokio::sync::{oneshot, Mutex};

use crate::session::{self, SessionInfo, SessionManager};

/// Shared application state managed by Tauri.
pub struct AppState {
    pub manager: Arc<Mutex<SessionManager>>,
    pub project_root: Arc<Mutex<Option<String>>>,
}

impl AppState {
    pub fn new() -> Self {
        Self {
            manager: Arc::new(Mutex::new(SessionManager::new())),
            project_root: Arc::new(Mutex::new(None)),
        }
    }
}

/// Create a new Claude Code session.
#[tauri::command]
pub async fn session_create(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    prompt: String,
) -> Result<String, String> {
    let project_root = state
        .project_root
        .lock()
        .await
        .clone()
        .ok_or("No project root set. Select a project folder first.")?;

    let session_id = uuid::Uuid::new_v4().to_string();
    let (cancel_tx, cancel_rx) = oneshot::channel::<()>();

    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64;

    let info = SessionInfo {
        id: session_id.clone(),
        prompt: prompt.clone(),
        working_directory: project_root.clone(),
        started_at: now,
        cli_session_id: None,
    };

    state.manager.lock().await.register(info, cancel_tx);

    let manager = state.manager.clone();
    let id = session_id.clone();

    tokio::spawn(async move {
        session::run_session(app, id.clone(), prompt, project_root, cancel_rx).await;
        manager.lock().await.session_finished(&id);
    });

    Ok(session_id)
}

/// Cancel a running session.
#[tauri::command]
pub async fn session_cancel(
    state: tauri::State<'_, AppState>,
    session_id: String,
) -> Result<bool, String> {
    Ok(state.manager.lock().await.cancel(&session_id))
}

/// Send a follow-up message to a completed session (resumes via CLI --resume).
#[tauri::command]
pub async fn session_input(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    session_id: String,
    message: String,
) -> Result<(), String> {
    let manager_lock = state.manager.lock().await;
    let session_info = manager_lock
        .get_session(&session_id)
        .ok_or("Session not found")?;

    let cli_session_id = session_info
        .cli_session_id
        .clone()
        .ok_or("Session has no CLI session ID — cannot resume")?;

    let working_directory = session_info.working_directory.clone();
    drop(manager_lock);

    let (cancel_tx, cancel_rx) = oneshot::channel::<()>();
    state.manager.lock().await.cancel_senders_insert(&session_id, cancel_tx);

    let manager = state.manager.clone();
    let id = session_id.clone();

    tokio::spawn(async move {
        session::run_session_resume(
            app,
            id.clone(),
            cli_session_id,
            message,
            working_directory,
            cancel_rx,
        )
        .await;
        manager.lock().await.session_finished(&id);
    });

    Ok(())
}

/// Set the project root directory and persist it to config.
#[tauri::command]
pub async fn workspace_set_root(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    path: String,
) -> Result<(), String> {
    *state.project_root.lock().await = Some(path.clone());

    // Persist to app config directory
    if let Some(config_dir) = app.path().app_config_dir().ok() {
        std::fs::create_dir_all(&config_dir).ok();
        let config_path = config_dir.join("workspace.json");
        let json = serde_json::json!({ "projectRoot": path });
        std::fs::write(config_path, json.to_string()).ok();
    }

    Ok(())
}

/// Get the current project root directory.
#[tauri::command]
pub async fn workspace_get_root(
    state: tauri::State<'_, AppState>,
) -> Result<Option<String>, String> {
    Ok(state.project_root.lock().await.clone())
}

/// Load the persisted project root from app config and restore it into state.
#[tauri::command]
pub async fn workspace_load_saved(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
) -> Result<Option<String>, String> {
    if let Some(config_dir) = app.path().app_config_dir().ok() {
        let config_path = config_dir.join("workspace.json");
        if config_path.exists() {
            if let Ok(content) = std::fs::read_to_string(&config_path) {
                if let Ok(json) = serde_json::from_str::<serde_json::Value>(&content) {
                    if let Some(root) = json.get("projectRoot").and_then(|v| v.as_str()) {
                        // Verify the directory still exists
                        if std::path::Path::new(root).is_dir() {
                            *state.project_root.lock().await = Some(root.to_string());
                            return Ok(Some(root.to_string()));
                        }
                    }
                }
            }
        }
    }
    Ok(None)
}

/// Get current git status for a directory.
#[tauri::command]
pub fn git_status(directory: String) -> Result<crate::git::GitState, String> {
    crate::git::get_git_status(std::path::Path::new(&directory))
        .ok_or_else(|| "Failed to get git status".to_string())
}

/// Save canvas layout to .diorama/layout.json in the project root.
#[tauri::command]
pub async fn canvas_save_layout(
    state: tauri::State<'_, AppState>,
    layout_json: String,
) -> Result<(), String> {
    let root = state
        .project_root
        .lock()
        .await
        .clone()
        .ok_or("No project root set")?;

    let dir = std::path::Path::new(&root).join(".diorama");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    std::fs::write(dir.join("layout.json"), layout_json).map_err(|e| e.to_string())?;
    Ok(())
}

/// Load canvas layout from .diorama/layout.json in the project root.
#[tauri::command]
pub async fn canvas_load_layout(
    state: tauri::State<'_, AppState>,
) -> Result<Option<String>, String> {
    let root = state
        .project_root
        .lock()
        .await
        .clone()
        .ok_or("No project root set")?;

    let path = std::path::Path::new(&root).join(".diorama").join("layout.json");
    if path.exists() {
        let content = std::fs::read_to_string(path).map_err(|e| e.to_string())?;
        Ok(Some(content))
    } else {
        Ok(None)
    }
}

/// Save user preferences to the app config directory.
#[tauri::command]
pub async fn preferences_save(
    app: tauri::AppHandle,
    preferences_json: String,
) -> Result<(), String> {
    if let Some(config_dir) = app.path().app_config_dir().ok() {
        std::fs::create_dir_all(&config_dir).map_err(|e| e.to_string())?;
        std::fs::write(config_dir.join("preferences.json"), preferences_json)
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Save session history to .diorama/sessions.json in the project root.
#[tauri::command]
pub async fn sessions_save(
    state: tauri::State<'_, AppState>,
    sessions_json: String,
) -> Result<(), String> {
    let root = state
        .project_root
        .lock()
        .await
        .clone()
        .ok_or("No project root set")?;

    let dir = std::path::Path::new(&root).join(".diorama");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    std::fs::write(dir.join("sessions.json"), sessions_json).map_err(|e| e.to_string())?;
    Ok(())
}

/// Load session history from .diorama/sessions.json in the project root.
#[tauri::command]
pub async fn sessions_load(
    state: tauri::State<'_, AppState>,
) -> Result<Option<String>, String> {
    let root = state
        .project_root
        .lock()
        .await
        .clone()
        .ok_or("No project root set")?;

    let path = std::path::Path::new(&root).join(".diorama").join("sessions.json");
    if path.exists() {
        let content = std::fs::read_to_string(path).map_err(|e| e.to_string())?;
        Ok(Some(content))
    } else {
        Ok(None)
    }
}

/// Load user preferences from the app config directory.
#[tauri::command]
pub async fn preferences_load(
    app: tauri::AppHandle,
) -> Result<Option<String>, String> {
    if let Some(config_dir) = app.path().app_config_dir().ok() {
        let path = config_dir.join("preferences.json");
        if path.exists() {
            let content = std::fs::read_to_string(path).map_err(|e| e.to_string())?;
            return Ok(Some(content));
        }
    }
    Ok(None)
}
