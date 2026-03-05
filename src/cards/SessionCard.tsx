import { memo, useState, useCallback, useEffect } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { motion, type Variants } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { invoke } from '@tauri-apps/api/core';
import { useSessionsStore } from '../store/sessions';
import { usePreferencesStore } from '../store/preferences';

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
  const [expanded, setExpanded] = useState(false);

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

  if (!session) return null;

  const isRunning = session.status === 'starting' || session.status === 'thinking' || session.status === 'tool_use';
  const variantKey = session.status in statusVariants ? session.status : 'starting';

  return (
    <motion.div
      className={`card card--session ${expanded ? 'card--expanded' : ''}`}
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
      </div>

      {session.error && (
        <div className="card__error">{session.error}</div>
      )}

      {expanded && session.outputText && (
        <div className="card__detail nodrag nowheel">
          {renderMarkdown ? (
            <div className="card__output card__output--markdown">
              <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
                {session.outputText}
              </ReactMarkdown>
            </div>
          ) : (
            <pre className="card__output">{session.outputText}</pre>
          )}
        </div>
      )}

      <Handle type="source" position={Position.Right} />
    </motion.div>
  );
});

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
