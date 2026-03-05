import { memo, useState, useCallback, useEffect } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { motion, type Variants } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { invoke } from '@tauri-apps/api/core';
import { useSessionsStore } from '../store/sessions';
import { usePreferencesStore } from '../store/preferences';
import { useFilterStore } from '../store/filter';
import type { ConversationTurn, ToolInvocation } from '../types';

type SessionCardData = {
  sessionId: string;
};

const statusVariants: Variants = {
  starting: {
    borderColor: 'var(--color-border)',
    boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
  },
  idle: {
    borderColor: 'var(--color-border)',
    boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
  },
  thinking: {
    borderColor: 'var(--color-status-thinking)',
    boxShadow: [
      '0 0 8px rgba(99,102,241,0.08)',
      '0 0 20px rgba(99,102,241,0.15)',
      '0 0 8px rgba(99,102,241,0.08)',
    ],
    transition: {
      boxShadow: { duration: 2, repeat: Infinity, ease: 'easeInOut' },
      borderColor: { duration: 0.3 },
    },
  },
  tool_use: {
    borderColor: 'var(--color-status-tool-use)',
    boxShadow: [
      '0 0 8px rgba(217,119,6,0.08)',
      '0 0 20px rgba(217,119,6,0.18)',
      '0 0 8px rgba(217,119,6,0.08)',
    ],
    transition: {
      boxShadow: { duration: 1, repeat: Infinity, ease: 'easeInOut' },
      borderColor: { duration: 0.3 },
    },
  },
  done: {
    borderColor: 'var(--color-border)',
    boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
    opacity: 0.7,
    transition: { duration: 0.5 },
  },
  error: {
    borderColor: 'var(--color-status-error)',
    boxShadow: [
      '0 0 8px rgba(220,38,38,0.08)',
      '0 0 16px rgba(220,38,38,0.15)',
      '0 0 8px rgba(220,38,38,0.08)',
    ],
    transition: {
      boxShadow: { duration: 1.5, repeat: Infinity, ease: 'easeInOut' },
      borderColor: { duration: 0.3 },
    },
  },
  cancelled: {
    borderColor: 'var(--color-border)',
    boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
    opacity: 0.5,
    transition: { duration: 0.3 },
  },
};

export const SessionCard = memo(function SessionCard({ data }: NodeProps) {
  const { sessionId } = data as SessionCardData;
  const session = useSessionsStore((s) => s.sessions[sessionId]);
  const renderMarkdown = usePreferencesStore((s) => s.preferences.output.renderMarkdown);
  const isDimmed = useFilterStore((s) => s.dimmedSessionIds.has(sessionId));
  const [expanded, setExpanded] = useState(false);
  const [followUp, setFollowUp] = useState('');
  const [sending, setSending] = useState(false);

  const handleCancel = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await invoke('session_cancel', { sessionId });
    } catch (err) {
      console.error('Failed to cancel session:', err);
    }
  }, [sessionId]);

  const handleToggle = useCallback(() => {
    setExpanded((prev) => !prev);
  }, []);

  const handleFollowUp = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!followUp.trim() || sending) return;

    const message = followUp.trim();
    setFollowUp('');
    setSending(true);

    // Add the user turn immediately
    useSessionsStore.getState().addTurn(sessionId, {
      role: 'user',
      content: message,
      timestamp: Date.now(),
      toolInvocations: [],
    });

    try {
      await invoke('session_input', { sessionId, message });
    } catch (err) {
      console.error('Failed to send follow-up:', err);
    } finally {
      setSending(false);
    }
  }, [sessionId, followUp, sending]);

  if (!session) return null;

  const isRunning = session.status === 'starting' || session.status === 'thinking' || session.status === 'tool_use';
  const canFollowUp = (session.status === 'done' || session.status === 'error') && session.cliSessionId;
  const variantKey = session.status in statusVariants ? session.status : 'starting';

  return (
    <motion.div
      className={`card card--session ${expanded ? 'card--expanded' : ''} ${isDimmed ? 'card--dimmed' : ''}`}
      variants={statusVariants}
      animate={variantKey}
      initial={false}
    >
      <Handle type="target" position={Position.Left} />

      <div className="card__header" onClick={handleToggle}>
        <span className={`card__status-dot card__status-dot--${session.status}`} />
        <span className="card__prompt">
          {session.prompt.length > 50
            ? session.prompt.slice(0, 50) + '...'
            : session.prompt}
        </span>
        {session.gitBranch && (
          <span className="card__branch">{session.gitBranch}</span>
        )}
        {isRunning && (
          <button
            className="card__cancel nodrag"
            onClick={handleCancel}
            title="Cancel session"
          >
            &#10005;
          </button>
        )}
      </div>

      <div className="card__body">
        <span className="card__status-label">{statusLabel(session.status)}</span>
        {session.currentTool && (
          <span className="card__tool">{session.currentTool}</span>
        )}
        <ElapsedTime session={session} />
        {session.costUsd != null && (
          <span className="card__cost">${session.costUsd.toFixed(4)}</span>
        )}
        {session.filesTouched.length > 0 && (
          <span className="card__files-touched">
            {session.filesTouched.length} file{session.filesTouched.length !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      {session.error && (
        <div className="card__error">{session.error}</div>
      )}

      {expanded && (
        <div className="card__detail nodrag nowheel">
          <div className="card__conversation">
            {session.turns.map((turn, i) => (
              <TurnView key={i} turn={turn} renderMarkdown={renderMarkdown} />
            ))}
          </div>

          {session.filesTouched.length > 0 && (
            <FilesTouchedList
              filesTouched={session.filesTouched}
              workingDirectory={session.workingDirectory}
            />
          )}

          {canFollowUp && (
            <form className="card__follow-up nodrag" onSubmit={handleFollowUp}>
              <input
                className="card__follow-up-input"
                type="text"
                placeholder="Follow up..."
                value={followUp}
                onChange={(e) => setFollowUp(e.target.value)}
                disabled={sending}
              />
              <button
                className="card__follow-up-send"
                type="submit"
                disabled={!followUp.trim() || sending}
              >
                Send
              </button>
            </form>
          )}
        </div>
      )}

      <Handle type="source" position={Position.Right} />
    </motion.div>
  );
});

function TurnView({ turn, renderMarkdown }: { turn: ConversationTurn; renderMarkdown: boolean }) {
  if (turn.role === 'user') {
    return (
      <div className="card__turn card__turn--user">
        <span className="card__turn-content">{turn.content}</span>
      </div>
    );
  }

  return (
    <div className="card__turn card__turn--assistant">
      {turn.toolInvocations.length > 0 && (
        <div className="card__tools">
          {turn.toolInvocations.map((inv, i) => (
            <ToolView key={i} invocation={inv} />
          ))}
        </div>
      )}
      {turn.content && (
        renderMarkdown ? (
          <div className="card__output card__output--markdown">
            <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
              {turn.content}
            </ReactMarkdown>
          </div>
        ) : (
          <pre className="card__output">{turn.content}</pre>
        )
      )}
    </div>
  );
}

function ToolView({ invocation }: { invocation: ToolInvocation }) {
  const [expanded, setExpanded] = useState(false);
  const successIcon = invocation.success === true ? '✓' : invocation.success === false ? '✗' : '…';
  const successClass = invocation.success === true ? 'card__tool-status--ok' :
    invocation.success === false ? 'card__tool-status--fail' : '';

  return (
    <div className="card__tool-invocation">
      <div
        className="card__tool-header nodrag"
        onClick={() => setExpanded((p) => !p)}
      >
        <span className={`card__tool-status ${successClass}`}>{successIcon}</span>
        <span className="card__tool-name">{invocation.toolName}</span>
        <span className="card__tool-expand">{expanded ? '▾' : '▸'}</span>
      </div>
      {expanded && invocation.inputPreview && (
        <pre className="card__tool-preview">{invocation.inputPreview}</pre>
      )}
    </div>
  );
}

function FilesTouchedList({ filesTouched, workingDirectory }: { filesTouched: string[]; workingDirectory: string }) {
  const [expanded, setExpanded] = useState(false);
  const prefix = workingDirectory.endsWith('/') ? workingDirectory : workingDirectory + '/';

  return (
    <div className="card__files-section">
      <div
        className="card__files-header nodrag"
        onClick={() => setExpanded((p) => !p)}
      >
        <span className="card__files-label">
          {filesTouched.length} file{filesTouched.length !== 1 ? 's' : ''} touched
        </span>
        <span className="card__tool-expand">{expanded ? '▾' : '▸'}</span>
      </div>
      {expanded && (
        <div className="card__files-list">
          {filesTouched.map((filePath) => (
            <span key={filePath} className="card__file-path">
              {filePath.startsWith(prefix) ? filePath.slice(prefix.length) : filePath}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Live elapsed time that ticks every second while the session is running. */
function ElapsedTime({ session }: { session: { status: string; startedAt: number; finishedAt: number | null; durationMs: number | null } }) {
  const [now, setNow] = useState(Date.now());
  const isRunning = session.status === 'starting' || session.status === 'thinking' || session.status === 'tool_use';

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  if (session.durationMs) {
    return <span className="card__elapsed">{formatDuration(session.durationMs)}</span>;
  }

  if (session.finishedAt) {
    return <span className="card__elapsed">{formatDuration(session.finishedAt - session.startedAt)}</span>;
  }

  if (isRunning) {
    return <span className="card__elapsed">{formatDuration(now - session.startedAt)}</span>;
  }

  return null;
}

function statusLabel(status: string): string {
  switch (status) {
    case 'starting': return 'Starting...';
    case 'thinking': return 'Thinking';
    case 'tool_use': return 'Using tool';
    case 'done': return 'Complete';
    case 'error': return 'Error';
    case 'cancelled': return 'Cancelled';
    default: return status;
  }
}

function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes}m ${remaining}s`;
}
