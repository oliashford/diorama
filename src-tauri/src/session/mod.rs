use std::collections::HashMap;

use serde::{Deserialize, Serialize};
use tauri::Emitter;
use tokio::io::AsyncBufReadExt;
use tokio::sync::oneshot;

use crate::ipc::events::{
    SessionInitPayload, SessionResultPayload, SessionStreamPayload, SessionToolEndPayload,
    SessionToolStartPayload,
};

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

/// Metadata about a running session.
#[derive(Debug, Clone, Serialize)]
pub struct SessionInfo {
    pub id: String,
    pub prompt: String,
    pub working_directory: String,
    pub started_at: u64,
    /// The Claude CLI's own session ID (used for --resume)
    pub cli_session_id: Option<String>,
}

/// Manages active Claude Code sessions.
pub struct SessionManager {
    cancel_senders: HashMap<String, oneshot::Sender<()>>,
    sessions: HashMap<String, SessionInfo>,
}

impl SessionManager {
    pub fn new() -> Self {
        Self {
            cancel_senders: HashMap::new(),
            sessions: HashMap::new(),
        }
    }

    pub fn register(
        &mut self,
        info: SessionInfo,
        cancel_sender: oneshot::Sender<()>,
    ) {
        let id = info.id.clone();
        self.sessions.insert(id.clone(), info);
        self.cancel_senders.insert(id, cancel_sender);
    }

    pub fn cancel(&mut self, id: &str) -> bool {
        self.sessions.remove(id);
        if let Some(sender) = self.cancel_senders.remove(id) {
            let _ = sender.send(());
            true
        } else {
            false
        }
    }

    pub fn session_finished(&mut self, id: &str) {
        self.cancel_senders.remove(id);
        // Keep the session info (don't remove) so we can look up cli_session_id for --resume
    }

    pub fn get_session(&self, id: &str) -> Option<&SessionInfo> {
        self.sessions.get(id)
    }

    pub fn set_cli_session_id(&mut self, id: &str, cli_session_id: String) {
        if let Some(info) = self.sessions.get_mut(id) {
            info.cli_session_id = Some(cli_session_id);
        }
    }

    pub fn cancel_senders_insert(&mut self, id: &str, sender: oneshot::Sender<()>) {
        self.cancel_senders.insert(id.to_string(), sender);
    }

    pub fn has_active_sessions(&self) -> bool {
        !self.cancel_senders.is_empty()
    }
}

/// Spawn a Claude Code session as a child process and stream events over IPC.
pub async fn run_session(
    app: tauri::AppHandle,
    session_id: String,
    prompt: String,
    working_directory: String,
    cancel_rx: oneshot::Receiver<()>,
) {
    // Emit session:init
    let _ = app.emit(
        "session:init",
        SessionInitPayload {
            session_id: session_id.clone(),
            prompt: prompt.clone(),
            working_directory: working_directory.clone(),
            cli_session_id: None,
        },
    );

    let child_result = tokio::process::Command::new("claude")
        .args([
            "-p",
            &prompt,
            "--output-format",
            "stream-json",
            "--verbose",
        ])
        .current_dir(&working_directory)
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::null())
        .stdin(std::process::Stdio::null())
        .spawn();

    let mut child = match child_result {
        Ok(c) => c,
        Err(e) => {
            let _ = app.emit(
                "session:result",
                SessionResultPayload {
                    session_id,
                    success: false,
                    error: Some(format!("Failed to spawn claude: {}", e)),
                    cost_usd: None,
                    total_tokens: None,
                    duration_ms: 0,
                },
            );
            return;
        }
    };

    let stdout = child.stdout.take().expect("stdout was piped");
    let reader = tokio::io::BufReader::new(stdout);

    tokio::select! {
        _ = process_stream(reader, &app, &session_id) => {
            let _ = child.wait().await;
        }
        _ = cancel_rx => {
            let _ = child.kill().await;
            let _ = app.emit(
                "session:result",
                SessionResultPayload {
                    session_id: session_id.clone(),
                    success: false,
                    error: Some("Session cancelled".to_string()),
                    cost_usd: None,
                    total_tokens: None,
                    duration_ms: 0,
                },
            );
        }
    }
}

/// Resume a Claude Code session with a follow-up message using --resume.
pub async fn run_session_resume(
    app: tauri::AppHandle,
    session_id: String,
    cli_session_id: String,
    message: String,
    working_directory: String,
    cancel_rx: oneshot::Receiver<()>,
) {
    // Emit session:init so the frontend knows we're starting a follow-up
    let _ = app.emit(
        "session:init",
        SessionInitPayload {
            session_id: session_id.clone(),
            prompt: message.clone(),
            working_directory: working_directory.clone(),
            cli_session_id: Some(cli_session_id.clone()),
        },
    );

    let child_result = tokio::process::Command::new("claude")
        .args([
            "--resume",
            &cli_session_id,
            "-p",
            &message,
            "--output-format",
            "stream-json",
            "--verbose",
        ])
        .current_dir(&working_directory)
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::null())
        .stdin(std::process::Stdio::null())
        .spawn();

    let mut child = match child_result {
        Ok(c) => c,
        Err(e) => {
            let _ = app.emit(
                "session:result",
                SessionResultPayload {
                    session_id,
                    success: false,
                    error: Some(format!("Failed to spawn claude --resume: {}", e)),
                    cost_usd: None,
                    total_tokens: None,
                    duration_ms: 0,
                },
            );
            return;
        }
    };

    let stdout = child.stdout.take().expect("stdout was piped");
    let reader = tokio::io::BufReader::new(stdout);

    tokio::select! {
        _ = process_stream(reader, &app, &session_id) => {
            let _ = child.wait().await;
        }
        _ = cancel_rx => {
            let _ = child.kill().await;
            let _ = app.emit(
                "session:result",
                SessionResultPayload {
                    session_id: session_id.clone(),
                    success: false,
                    error: Some("Session cancelled".to_string()),
                    cost_usd: None,
                    total_tokens: None,
                    duration_ms: 0,
                },
            );
        }
    }
}

/// Read stdout line by line, parse stream-json events, and emit IPC events.
/// Also captures the CLI session_id from the system event.
async fn process_stream(
    reader: tokio::io::BufReader<tokio::process::ChildStdout>,
    app: &tauri::AppHandle,
    session_id: &str,
) {
    let mut lines = reader.lines();

    while let Ok(Some(line)) = lines.next_line().await {
        if line.trim().is_empty() {
            continue;
        }

        let Ok(event) = serde_json::from_str::<serde_json::Value>(&line) else {
            continue;
        };

        let event_type = event
            .get("type")
            .and_then(|t| t.as_str())
            .unwrap_or("");

        match event_type {
            "system" => {
                // Capture CLI session ID from the system event
                let cli_sid = event
                    .get("session_id")
                    .and_then(|s| s.as_str())
                    .map(|s| s.to_string());

                // Emit the CLI session ID so the frontend can store it
                if let Some(ref sid) = cli_sid {
                    let _ = app.emit(
                        "session:stream",
                        SessionStreamPayload {
                            session_id: session_id.to_string(),
                            kind: "cli_session_id".to_string(),
                            text: Some(sid.clone()),
                            tool_name: None,
                        },
                    );
                }

                let _ = app.emit(
                    "session:stream",
                    SessionStreamPayload {
                        session_id: session_id.to_string(),
                        kind: "system_init".to_string(),
                        text: None,
                        tool_name: None,
                    },
                );
            }
            "assistant" => {
                if let Some(message) = event.get("message") {
                    if let Some(content) = message.get("content").and_then(|c| c.as_array()) {
                        for block in content {
                            let block_type = block
                                .get("type")
                                .and_then(|t| t.as_str())
                                .unwrap_or("");

                            match block_type {
                                "text" => {
                                    let text = block
                                        .get("text")
                                        .and_then(|t| t.as_str())
                                        .unwrap_or("");
                                    let _ = app.emit(
                                        "session:stream",
                                        SessionStreamPayload {
                                            session_id: session_id.to_string(),
                                            kind: "text".to_string(),
                                            text: Some(text.to_string()),
                                            tool_name: None,
                                        },
                                    );
                                }
                                "tool_use" => {
                                    let tool_name = block
                                        .get("name")
                                        .and_then(|n| n.as_str())
                                        .unwrap_or("unknown");
                                    let _ = app.emit(
                                        "session:tool-start",
                                        SessionToolStartPayload {
                                            session_id: session_id.to_string(),
                                            tool_name: tool_name.to_string(),
                                            input_preview: block
                                                .get("input")
                                                .map(|i| {
                                                    let s = i.to_string();
                                                    if s.len() > 200 {
                                                        format!("{}...", &s[..200])
                                                    } else {
                                                        s
                                                    }
                                                })
                                                .unwrap_or_default(),
                                        },
                                    );
                                }
                                "tool_result" => {
                                    let _ = app.emit(
                                        "session:tool-end",
                                        SessionToolEndPayload {
                                            session_id: session_id.to_string(),
                                            tool_name: String::new(),
                                            success: !block
                                                .get("is_error")
                                                .and_then(|e| e.as_bool())
                                                .unwrap_or(false),
                                        },
                                    );
                                }
                                _ => {}
                            }
                        }
                    }
                }
            }
            "result" => {
                let success =
                    !event.get("is_error").and_then(|e| e.as_bool()).unwrap_or(false);
                let cost_usd = event.get("cost_usd").and_then(|c| c.as_f64());
                let total_in = event
                    .get("total_tokens_in")
                    .and_then(|t| t.as_u64())
                    .unwrap_or(0);
                let total_out = event
                    .get("total_tokens_out")
                    .and_then(|t| t.as_u64())
                    .unwrap_or(0);
                let duration_ms = event
                    .get("duration_ms")
                    .and_then(|d| d.as_u64())
                    .unwrap_or(0);

                let _ = app.emit(
                    "session:result",
                    SessionResultPayload {
                        session_id: session_id.to_string(),
                        success,
                        error: if success {
                            None
                        } else {
                            event
                                .get("result")
                                .and_then(|r| r.as_str())
                                .map(|s| s.to_string())
                        },
                        cost_usd,
                        total_tokens: Some(total_in + total_out),
                        duration_ms,
                    },
                );
            }
            _ => {}
        }
    }
}
