use std::path::Path;
use std::process::Command;
use std::sync::Arc;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::Emitter;
use tokio::sync::Mutex;

/// Status of a file in the git working tree.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum FileStatus {
    Modified,
    Added,
    Deleted,
    Renamed,
    Untracked,
    Staged,
}

/// A file with its git status.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitFile {
    pub path: String,
    pub status: FileStatus,
}

/// Current git state for the project.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitState {
    pub branch: String,
    pub ahead: u32,
    pub behind: u32,
    pub files: Vec<GitFile>,
    pub modified_count: u32,
    pub staged_count: u32,
    pub untracked_count: u32,
}

/// Parse the output of `git status --porcelain=v1 -b` into a GitState.
pub fn parse_git_status(output: &str) -> GitState {
    let mut branch = String::from("unknown");
    let mut ahead: u32 = 0;
    let mut behind: u32 = 0;
    let mut files = Vec::new();
    let mut modified_count: u32 = 0;
    let mut staged_count: u32 = 0;
    let mut untracked_count: u32 = 0;

    for line in output.lines() {
        if let Some(rest) = line.strip_prefix("## ") {
            // Parse branch line: "## main...origin/main [ahead 1, behind 2]"
            let branch_part = rest.split("...").next().unwrap_or(rest);
            // Also handle "## No commits yet on main"
            branch = if let Some(b) = branch_part.strip_prefix("No commits yet on ") {
                b.to_string()
            } else {
                branch_part.split(' ').next().unwrap_or(branch_part).to_string()
            };

            if let Some(bracket_start) = rest.find('[') {
                if let Some(bracket_end) = rest.find(']') {
                    let info = &rest[bracket_start + 1..bracket_end];
                    for part in info.split(", ") {
                        let part = part.trim();
                        if let Some(n) = part.strip_prefix("ahead ") {
                            ahead = n.parse().unwrap_or(0);
                        } else if let Some(n) = part.strip_prefix("behind ") {
                            behind = n.parse().unwrap_or(0);
                        }
                    }
                }
            }
            continue;
        }

        if line.len() < 3 {
            continue;
        }

        let index_status = line.as_bytes()[0];
        let worktree_status = line.as_bytes()[1];
        let path = line[3..].trim().to_string();

        // Determine file status and count
        if index_status == b'?' && worktree_status == b'?' {
            files.push(GitFile {
                path,
                status: FileStatus::Untracked,
            });
            untracked_count += 1;
        } else {
            // Index (staged) changes
            if index_status != b' ' && index_status != b'?' {
                let status = match index_status {
                    b'A' => FileStatus::Added,
                    b'D' => FileStatus::Deleted,
                    b'R' => FileStatus::Renamed,
                    _ => FileStatus::Staged,
                };
                files.push(GitFile {
                    path: path.clone(),
                    status,
                });
                staged_count += 1;
            }

            // Worktree (unstaged) changes
            if worktree_status != b' ' && worktree_status != b'?' {
                let status = match worktree_status {
                    b'D' => FileStatus::Deleted,
                    _ => FileStatus::Modified,
                };
                // Avoid duplicate entries
                if index_status == b' ' || index_status == b'?' {
                    files.push(GitFile { path, status });
                }
                modified_count += 1;
            }
        }
    }

    GitState {
        branch,
        ahead,
        behind,
        files,
        modified_count,
        staged_count,
        untracked_count,
    }
}

/// Run `git status --porcelain=v1 -b` in the given directory.
pub fn get_git_status(dir: &Path) -> Option<GitState> {
    let output = Command::new("git")
        .args(["status", "--porcelain=v1", "-b"])
        .current_dir(dir)
        .output()
        .ok()?;

    if !output.status.success() {
        return None;
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    Some(parse_git_status(&stdout))
}

/// Start a background task that polls git status every 5 seconds and emits events.
pub fn start_git_poller(app: tauri::AppHandle, project_root: Arc<Mutex<Option<String>>>) {
    tauri::async_runtime::spawn(async move {
        let mut last_state: Option<String> = None;
        let mut last_root: Option<String> = None;

        loop {
            tokio::time::sleep(Duration::from_secs(5)).await;

            let root = project_root.lock().await.clone();
            let Some(root) = root else {
                last_root = None;
                last_state = None;
                continue;
            };

            // Reset cached state when project root changes to force re-emit
            if last_root.as_ref() != Some(&root) {
                last_root = Some(root.clone());
                last_state = None;
            }

            let path = Path::new(&root);
            if let Some(state) = get_git_status(path) {
                // Only emit if state changed (compare serialized JSON)
                let serialized = serde_json::to_string(&state).unwrap_or_default();
                if last_state.as_ref() != Some(&serialized) {
                    last_state = Some(serialized);
                    let _ = app.emit("git:state-changed", &state);
                }
            }
        }
    });
}
