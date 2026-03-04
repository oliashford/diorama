use serde::Deserialize;

#[derive(Debug, Deserialize)]
pub struct SessionCreateParams {
    pub prompt: String,
    pub working_directory: String,
}

/// Create a new Claude Code session.
#[tauri::command]
pub fn session_create(_params: SessionCreateParams) -> Result<String, String> {
    // TODO: spawn claude -p process and return session ID
    Ok(format!("session-{}", uuid_v4()))
}

/// Cancel a running session.
#[tauri::command]
pub fn session_cancel(session_id: String) -> Result<(), String> {
    // TODO: kill the session process
    let _ = session_id;
    Ok(())
}

/// Get current git status for a directory.
#[tauri::command]
pub fn git_status(_directory: String) -> Result<crate::git::GitState, String> {
    // TODO: run git status and parse output
    Ok(crate::git::GitState {
        branch: "main".to_string(),
        ahead: 0,
        behind: 0,
        files: vec![],
        modified_count: 0,
        staged_count: 0,
        untracked_count: 0,
    })
}

/// Set the project root directory.
#[tauri::command]
pub fn workspace_set_root(path: String) -> Result<(), String> {
    // TODO: update project root, restart file watcher
    let _ = path;
    Ok(())
}

/// Simple UUID v4 generator (placeholder — will use a proper crate later).
fn uuid_v4() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let t = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    format!("{:032x}", t)
}
