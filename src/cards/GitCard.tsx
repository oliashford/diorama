import { memo } from 'react';
import type { NodeProps } from '@xyflow/react';
import type { GitState } from '../types';

type GitCardData = {
  gitState: GitState;
};

export const GitCard = memo(function GitCard({ data }: NodeProps) {
  const { gitState } = data as GitCardData;

  return (
    <div className="card card--git">
      <div className="card__header">
        <span className="card__title">Git</span>
      </div>
      <div className="card__body">
        <span className="card__branch">{gitState.branch}</span>
        {gitState.modifiedCount > 0 && (
          <span className="card__meta">{gitState.modifiedCount} modified</span>
        )}
        {gitState.stagedCount > 0 && (
          <span className="card__meta">{gitState.stagedCount} staged</span>
        )}
        {gitState.untrackedCount > 0 && (
          <span className="card__meta">{gitState.untrackedCount} untracked</span>
        )}
      </div>
    </div>
  );
});
