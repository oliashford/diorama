/** Status of a Claude Code agent session */
export type SessionStatus =
  | 'starting'
  | 'idle'
  | 'thinking'
  | 'tool_use'
  | 'done'
  | 'error'
  | 'cancelled';

/** A Claude Code agent session */
export interface Session {
  id: string;
  prompt: string;
  status: SessionStatus;
  workingDirectory: string;
  startedAt: number;
  finishedAt: number | null;
  parentSessionId: string | null;
  /** Current tool being used, if status is 'tool_use' */
  currentTool: string | null;
  /** Accumulated text output from the session */
  outputText: string;
  /** Error message if status is 'error' */
  error: string | null;
  /** Cost in USD, available after completion */
  costUsd: number | null;
  /** Total tokens used, available after completion */
  totalTokens: number | null;
  /** Duration in milliseconds */
  durationMs: number | null;
  /** Files touched by this session (from tool_use events) */
  filesTouched: string[];
}
