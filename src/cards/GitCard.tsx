import { memo, useState, useCallback } from 'react';
import type { NodeProps } from '@xyflow/react';
import { motion, AnimatePresence } from 'motion/react';
import { useGitStore } from '../store/git';

export const GitCard = memo(function GitCard(_props: NodeProps) {
  const gitState = useGitStore((s) => s.gitState);
  const [expanded, setExpanded] = useState(false);

  const handleToggle = useCallback(() => {
    setExpanded((prev) => !prev);
  }, []);

  if (!gitState) {
    return (
      <div className="card card--git">
        <div className="card__header">
          <span className="card__prompt">Git</span>
        </div>
        <div className="card__body">
          <span className="card__status-label">Loading...</span>
        </div>
      </div>
    );
  }

  const totalChanges = gitState.modifiedCount + gitState.stagedCount + gitState.untrackedCount;

  return (
    <div className={`card card--git ${expanded ? 'card--git-expanded' : ''}`}>
      <div className="card__header" onClick={handleToggle} style={{ cursor: 'pointer' }}>
        <span className="git-card__branch-icon">&#9744;</span>
        <span className="card__prompt">{gitState.branch}</span>
        {(gitState.ahead > 0 || gitState.behind > 0) && (
          <span className="git-card__sync">
            {gitState.ahead > 0 && `↑${gitState.ahead}`}
            {gitState.ahead > 0 && gitState.behind > 0 && ' '}
            {gitState.behind > 0 && `↓${gitState.behind}`}
          </span>
        )}
      </div>
      {totalChanges > 0 ? (
        <div className="card__body git-card__counts">
          {gitState.modifiedCount > 0 && (
            <span className="git-card__count git-card__count--modified">
              {gitState.modifiedCount} modified
            </span>
          )}
          {gitState.stagedCount > 0 && (
            <span className="git-card__count git-card__count--staged">
              {gitState.stagedCount} staged
            </span>
          )}
          {gitState.untrackedCount > 0 && (
            <span className="git-card__count git-card__count--untracked">
              {gitState.untrackedCount} untracked
            </span>
          )}
        </div>
      ) : (
        <div className="card__body">
          <span className="card__status-label">Clean</span>
        </div>
      )}

      <AnimatePresence>
        {expanded && gitState.files.length > 0 && (
          <motion.div
            className="card__detail nodrag nowheel"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <ul className="git-card__file-list">
              {gitState.files.map((file) => (
                <li key={file.path} className="git-card__file">
                  <span className={`git-card__file-status git-card__file-status--${file.status}`}>
                    {statusChar(file.status)}
                  </span>
                  <span className="git-card__file-path">{file.path}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

function statusChar(status: string): string {
  switch (status) {
    case 'modified': return 'M';
    case 'added': return 'A';
    case 'deleted': return 'D';
    case 'renamed': return 'R';
    case 'untracked': return '?';
    case 'staged': return 'S';
    default: return '·';
  }
}
