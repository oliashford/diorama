use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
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

/// Workspace config stored in app config directory.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecentProject {
    pub path: String,
    pub name: String,
    pub last_opened: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceConfig {
    pub current_project: Option<String>,
    pub recent_projects: Vec<RecentProject>,
}

const MAX_RECENT_PROJECTS: usize = 10;

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

fn project_name_from_path(path: &str) -> String {
    std::path::Path::new(path)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("Unknown")
        .to_string()
}

fn read_workspace_config(config_dir: &std::path::Path) -> WorkspaceConfig {
    let config_path = config_dir.join("workspace.json");
    if !config_path.exists() {
        return WorkspaceConfig {
            current_project: None,
            recent_projects: vec![],
        };
    }

    let content = match std::fs::read_to_string(&config_path) {
        Ok(c) => c,
        Err(_) => {
            return WorkspaceConfig {
                current_project: None,
                recent_projects: vec![],
            }
        }
    };

    // Try new format first
    if let Ok(config) = serde_json::from_str::<WorkspaceConfig>(&content) {
        return config;
    }

    // Migrate from old format: { "projectRoot": "..." }
    if let Ok(json) = serde_json::from_str::<serde_json::Value>(&content) {
        if let Some(root) = json.get("projectRoot").and_then(|v| v.as_str()) {
            let path = root.to_string();
            return WorkspaceConfig {
                current_project: Some(path.clone()),
                recent_projects: vec![RecentProject {
                    name: project_name_from_path(&path),
                    path,
                    last_opened: now_ms(),
                }],
            };
        }
    }

    WorkspaceConfig {
        current_project: None,
        recent_projects: vec![],
    }
}

fn write_workspace_config(
    config_dir: &std::path::Path,
    config: &WorkspaceConfig,
) -> Result<(), String> {
    std::fs::create_dir_all(config_dir).map_err(|e| e.to_string())?;
    let json = serde_json::to_string_pretty(config).map_err(|e| e.to_string())?;
    std::fs::write(config_dir.join("workspace.json"), json).map_err(|e| e.to_string())?;
    Ok(())
}

/// Set the project root directory, update recents, and persist config.
#[tauri::command]
pub async fn workspace_set_root(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    path: String,
) -> Result<String, String> {
    // Validate path exists
    if !std::path::Path::new(&path).is_dir() {
        return Err(format!("Directory does not exist: {}", path));
    }

    *state.project_root.lock().await = Some(path.clone());

    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|e| e.to_string())?;

    let mut config = read_workspace_config(&config_dir);
    config.current_project = Some(path.clone());

    // Upsert into recent_projects
    config.recent_projects.retain(|p| p.path != path);
    config.recent_projects.insert(
        0,
        RecentProject {
            name: project_name_from_path(&path),
            path: path.clone(),
            last_opened: now_ms(),
        },
    );
    config.recent_projects.truncate(MAX_RECENT_PROJECTS);

    write_workspace_config(&config_dir, &config)?;

    serde_json::to_string(&config).map_err(|e| e.to_string())
}

/// Get the current project root directory.
#[tauri::command]
pub async fn workspace_get_root(
    state: tauri::State<'_, AppState>,
) -> Result<Option<String>, String> {
    Ok(state.project_root.lock().await.clone())
}

/// Load the persisted workspace config and restore the current project into state.
#[tauri::command]
pub async fn workspace_load_saved(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
) -> Result<String, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|e| e.to_string())?;

    let mut config = read_workspace_config(&config_dir);

    // Validate current project still exists
    if let Some(ref current) = config.current_project {
        if !std::path::Path::new(current).is_dir() {
            config.current_project = None;
        }
    }

    // Filter out dead paths from recents
    config
        .recent_projects
        .retain(|p| std::path::Path::new(&p.path).is_dir());

    // If we migrated from old format, write new format back
    write_workspace_config(&config_dir, &config).ok();

    // Set project root in state
    if let Some(ref current) = config.current_project {
        *state.project_root.lock().await = Some(current.clone());
    }

    serde_json::to_string(&config).map_err(|e| e.to_string())
}

/// List recent projects (validates paths still exist).
#[tauri::command]
pub async fn workspace_list_recent(
    app: tauri::AppHandle,
) -> Result<String, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|e| e.to_string())?;

    let config = read_workspace_config(&config_dir);
    let valid: Vec<&RecentProject> = config
        .recent_projects
        .iter()
        .filter(|p| std::path::Path::new(&p.path).is_dir())
        .collect();

    serde_json::to_string(&valid).map_err(|e| e.to_string())
}

/// Remove a project from the recent projects list.
#[tauri::command]
pub async fn workspace_remove_recent(
    app: tauri::AppHandle,
    path: String,
) -> Result<(), String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|e| e.to_string())?;

    let mut config = read_workspace_config(&config_dir);
    config.recent_projects.retain(|p| p.path != path);
    write_workspace_config(&config_dir, &config)
}

/// Check if there are any active (running) sessions.
#[tauri::command]
pub async fn session_has_active(
    state: tauri::State<'_, AppState>,
) -> Result<bool, String> {
    Ok(state.manager.lock().await.has_active_sessions())
}

/// Get current git status for a directory.
#[tauri::command]
pub fn git_status(directory: String) -> Result<crate::git::GitState, String> {
    crate::git::get_git_status(std::path::Path::new(&directory))
        .ok_or_else(|| "Failed to get git status".to_string())
}

/// Get the list of git branches for a directory.
#[tauri::command]
pub fn git_branch_list(directory: String) -> Result<Vec<crate::git::GitBranch>, String> {
    crate::git::get_git_branches(std::path::Path::new(&directory))
        .ok_or_else(|| "Failed to get git branches".to_string())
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

/// Save templates to .diorama/templates.json in the project root.
#[tauri::command]
pub async fn templates_save(
    state: tauri::State<'_, AppState>,
    templates_json: String,
) -> Result<(), String> {
    let root = state
        .project_root
        .lock()
        .await
        .clone()
        .ok_or("No project root set")?;

    let dir = std::path::Path::new(&root).join(".diorama");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    std::fs::write(dir.join("templates.json"), templates_json).map_err(|e| e.to_string())?;
    Ok(())
}

/// Load templates from .diorama/templates.json in the project root.
#[tauri::command]
pub async fn templates_load(
    state: tauri::State<'_, AppState>,
) -> Result<Option<String>, String> {
    let root = state
        .project_root
        .lock()
        .await
        .clone()
        .ok_or("No project root set")?;

    let path = std::path::Path::new(&root).join(".diorama").join("templates.json");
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
