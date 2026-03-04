use serde::{Deserialize, Serialize};

/// Status of a Claude Code agent session.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum SessionStatus {
    Starting,
    Idle,
    Thinking,
    ToolUse,
    Done,
    Error,
    Cancelled,
}

/// Represents a Claude Code agent session managed by the backend.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Session {
    pub id: String,
    pub prompt: String,
    pub status: SessionStatus,
    pub working_directory: String,
    pub started_at: u64,
    pub finished_at: Option<u64>,
    pub parent_session_id: Option<String>,
    pub current_tool: Option<String>,
    pub error: Option<String>,
    pub cost_usd: Option<f64>,
    pub total_tokens: Option<u64>,
    pub duration_ms: Option<u64>,
}
