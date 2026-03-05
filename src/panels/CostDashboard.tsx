import { useState, useMemo, useCallback } from 'react';
import { useSessionsStore } from '../store/sessions';
import type { Session } from '../types';

interface CostDashboardProps {
  onClose: () => void;
}

type TimeRange = 'today' | 'week' | 'all';

function getTimeRangeStart(range: TimeRange): number {
  if (range === 'all') return 0;
  const now = new Date();
  if (range === 'today') {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  }
  // week
  const dayOfWeek = now.getDay();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek);
  return start.getTime();
}

function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (minutes < 60) return `${minutes}m ${remainingSeconds}s`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}

function formatTokens(tokens: number): string {
  if (tokens < 1000) return String(tokens);
  if (tokens < 1_000_000) return `${(tokens / 1000).toFixed(1)}k`;
  return `${(tokens / 1_000_000).toFixed(2)}M`;
}

export function CostDashboard({ onClose }: CostDashboardProps) {
  const sessions = useSessionsStore((s) => s.sessions);
  const [timeRange, setTimeRange] = useState<TimeRange>('all');

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) onClose();
    },
    [onClose],
  );

  const rangeStart = getTimeRangeStart(timeRange);

  const completedSessions = useMemo(() => {
    return Object.values(sessions)
      .filter((s): s is Session & { finishedAt: number } =>
        s.finishedAt !== null && s.costUsd !== null && s.finishedAt >= rangeStart
      )
      .sort((a, b) => b.finishedAt - a.finishedAt);
  }, [sessions, rangeStart]);

  const summary = useMemo(() => {
    let totalCost = 0;
    let totalTokens = 0;
    let totalDuration = 0;
    let errorCount = 0;

    for (const s of completedSessions) {
      totalCost += s.costUsd ?? 0;
      totalTokens += s.totalTokens ?? 0;
      totalDuration += s.durationMs ?? 0;
      if (s.status === 'error') errorCount++;
    }

    return { totalCost, totalTokens, totalDuration, sessionCount: completedSessions.length, errorCount };
  }, [completedSessions]);

  return (
    <div className="settings-backdrop" onClick={handleBackdropClick}>
      <div className="cost-dashboard">
        <div className="cost-dashboard__header">
          <h2 className="cost-dashboard__title">Usage</h2>
          <div className="cost-dashboard__time-range">
            {(['today', 'week', 'all'] as const).map((range) => (
              <button
                key={range}
                className={`cost-dashboard__range-btn ${timeRange === range ? 'cost-dashboard__range-btn--active' : ''}`}
                onClick={() => setTimeRange(range)}
              >
                {range === 'today' ? 'Today' : range === 'week' ? 'This Week' : 'All Time'}
              </button>
            ))}
          </div>
          <button className="settings-panel__close" onClick={onClose}>
            &#10005;
          </button>
        </div>

        <div className="cost-dashboard__summary">
          <div className="cost-dashboard__stat">
            <span className="cost-dashboard__stat-value">${summary.totalCost.toFixed(4)}</span>
            <span className="cost-dashboard__stat-label">Total Cost</span>
          </div>
          <div className="cost-dashboard__stat">
            <span className="cost-dashboard__stat-value">{formatTokens(summary.totalTokens)}</span>
            <span className="cost-dashboard__stat-label">Tokens</span>
          </div>
          <div className="cost-dashboard__stat">
            <span className="cost-dashboard__stat-value">{formatDuration(summary.totalDuration)}</span>
            <span className="cost-dashboard__stat-label">Duration</span>
          </div>
          <div className="cost-dashboard__stat">
            <span className="cost-dashboard__stat-value">{summary.sessionCount}</span>
            <span className="cost-dashboard__stat-label">Sessions</span>
          </div>
        </div>

        <div className="cost-dashboard__table-wrap">
          {completedSessions.length === 0 ? (
            <div className="cost-dashboard__empty">No sessions in this time range</div>
          ) : (
            <table className="cost-dashboard__table">
              <thead>
                <tr>
                  <th>Prompt</th>
                  <th>Cost</th>
                  <th>Tokens</th>
                  <th>Duration</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {completedSessions.map((s) => (
                  <tr key={s.id}>
                    <td className="cost-dashboard__prompt-cell" title={s.prompt}>
                      {s.prompt.length > 60 ? s.prompt.slice(0, 60) + '...' : s.prompt}
                    </td>
                    <td className="cost-dashboard__mono">${(s.costUsd ?? 0).toFixed(4)}</td>
                    <td className="cost-dashboard__mono">{formatTokens(s.totalTokens ?? 0)}</td>
                    <td className="cost-dashboard__mono">{formatDuration(s.durationMs ?? 0)}</td>
                    <td>
                      <span className={`cost-dashboard__status cost-dashboard__status--${s.status}`}>
                        {s.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
