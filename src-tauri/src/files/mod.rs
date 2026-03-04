use serde::{Deserialize, Serialize};

/// A file change event detected by the file watcher.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FileChangeEvent {
    pub path: String,
    /// The session that caused this change, if attributable.
    pub session_id: Option<String>,
}
