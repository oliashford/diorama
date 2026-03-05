use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionInitPayload {
    pub session_id: String,
    pub prompt: String,
    pub working_directory: String,
    pub cli_session_id: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionStreamPayload {
    pub session_id: String,
    /// "system_init", "text", "thinking"
    pub kind: String,
    pub text: Option<String>,
    pub tool_name: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionToolStartPayload {
    pub session_id: String,
    pub tool_name: String,
    pub input_preview: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionToolEndPayload {
    pub session_id: String,
    pub tool_name: String,
    pub success: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionResultPayload {
    pub session_id: String,
    pub success: bool,
    pub error: Option<String>,
    pub cost_usd: Option<f64>,
    pub total_tokens: Option<u64>,
    pub duration_ms: u64,
}
