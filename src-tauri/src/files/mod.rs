use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

use notify::{Config, Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::Serialize;
use tauri::Emitter;
use tokio::sync::Mutex;

/// A file change event emitted to the frontend.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileChangeEvent {
    pub path: String,
}

/// Directories to ignore when watching for file changes.
const IGNORED_DIRS: &[&str] = &[".git", "node_modules", "target", ".diorama"];

/// Returns true if the path contains any ignored directory component.
fn should_ignore(path: &Path) -> bool {
    path.components().any(|c| {
        if let std::path::Component::Normal(name) = c {
            IGNORED_DIRS
                .iter()
                .any(|ignored| name.to_string_lossy() == *ignored)
        } else {
            false
        }
    })
}

/// Returns true if the event kind represents an actual file change
/// (create, modify content, or remove), filtering out directory events
/// and metadata-only changes.
fn is_relevant_event(kind: &EventKind) -> bool {
    matches!(
        kind,
        EventKind::Create(notify::event::CreateKind::File)
            | EventKind::Modify(notify::event::ModifyKind::Data(_))
            | EventKind::Modify(notify::event::ModifyKind::Name(_))
            | EventKind::Remove(notify::event::RemoveKind::File)
    )
}

/// Start a background file watcher that monitors the project root directory
/// and emits `file:changed` events to the frontend when files are modified.
///
/// The watcher uses `notify::RecommendedWatcher` with debouncing handled
/// manually via a collection window, since notify v7 removed the built-in
/// debouncer from the core crate.
pub fn start_file_watcher(app: tauri::AppHandle, project_root: Arc<Mutex<Option<String>>>) {
    tauri::async_runtime::spawn(async move {
        loop {
            // Wait for a project root to be set.
            let root = loop {
                let maybe_root = project_root.lock().await.clone();
                if let Some(root) = maybe_root {
                    break root;
                }
                tokio::time::sleep(Duration::from_secs(1)).await;
            };

            let root_path = PathBuf::from(&root);
            if !root_path.is_dir() {
                eprintln!(
                    "[file-watcher] project root is not a directory: {}",
                    root_path.display()
                );
                tokio::time::sleep(Duration::from_secs(5)).await;
                continue;
            }

            println!(
                "[file-watcher] starting watcher for: {}",
                root_path.display()
            );

            // Channel for receiving raw notify events.
            let (tx, mut rx) = tokio::sync::mpsc::channel::<Event>(256);

            // Create the watcher. We must keep it alive for the duration of watching.
            let watcher_result: Result<RecommendedWatcher, notify::Error> =
                RecommendedWatcher::new(
                    move |res: Result<Event, notify::Error>| {
                        if let Ok(event) = res {
                            // Non-blocking send; if the channel is full we drop the event
                            // (the debounce window will catch subsequent ones).
                            let _ = tx.try_send(event);
                        }
                    },
                    Config::default(),
                );

            let mut watcher = match watcher_result {
                Ok(w) => w,
                Err(e) => {
                    eprintln!("[file-watcher] failed to create watcher: {e}");
                    tokio::time::sleep(Duration::from_secs(5)).await;
                    continue;
                }
            };

            if let Err(e) = watcher.watch(&root_path, RecursiveMode::Recursive) {
                eprintln!("[file-watcher] failed to watch directory: {e}");
                tokio::time::sleep(Duration::from_secs(5)).await;
                continue;
            }

            // Debounce loop: collect events for 500ms, then emit deduplicated paths.
            loop {
                // Wait for the first event (blocks until something happens).
                let first = rx.recv().await;
                if first.is_none() {
                    // Channel closed — watcher was dropped, restart.
                    break;
                }

                let mut pending_paths: HashSet<String> = HashSet::new();

                // Process the first event.
                if let Some(event) = first {
                    collect_paths(&event, &root_path, &mut pending_paths);
                }

                // Collect more events within the debounce window.
                let debounce_deadline =
                    tokio::time::Instant::now() + Duration::from_millis(500);
                loop {
                    let remaining = debounce_deadline.saturating_duration_since(
                        tokio::time::Instant::now(),
                    );
                    if remaining.is_zero() {
                        break;
                    }

                    match tokio::time::timeout(remaining, rx.recv()).await {
                        Ok(Some(event)) => {
                            collect_paths(&event, &root_path, &mut pending_paths);
                        }
                        Ok(None) => {
                            // Channel closed.
                            break;
                        }
                        Err(_) => {
                            // Timeout — debounce window expired.
                            break;
                        }
                    }
                }

                // Emit deduplicated events.
                for path in &pending_paths {
                    let payload = FileChangeEvent {
                        path: path.clone(),
                    };
                    let _ = app.emit("file:changed", &payload);
                }

                // Check if project root has changed; if so, restart the watcher.
                let current_root = project_root.lock().await.clone();
                if current_root.as_deref() != Some(&root) {
                    println!("[file-watcher] project root changed, restarting watcher");
                    break;
                }
            }

            // Watcher is dropped here when we break out of the inner loop,
            // which stops the OS-level file watch. The outer loop will
            // re-create it for the new (or same) project root.
        }
    });
}

/// Extract relevant file paths from a notify event and add them (as
/// project-root-relative strings) to the pending set.
fn collect_paths(event: &Event, root_path: &Path, pending: &mut HashSet<String>) {
    if !is_relevant_event(&event.kind) {
        return;
    }

    for path in &event.paths {
        if should_ignore(path) {
            continue;
        }

        // Make the path relative to the project root.
        if let Ok(relative) = path.strip_prefix(root_path) {
            let rel_str = relative.to_string_lossy().to_string();
            if !rel_str.is_empty() {
                pending.insert(rel_str);
            }
        }
    }
}
