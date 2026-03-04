import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { Session } from '../types';

type SessionCardData = {
  session: Session;
};

export const SessionCard = memo(function SessionCard({ data }: NodeProps) {
  const { session } = data as SessionCardData;

  return (
    <div className="card card--session">
      <Handle type="target" position={Position.Left} />
      <div className="card__header">
        <span className={`card__status card__status--${session.status}`} />
        <span className="card__title">
          {session.prompt.length > 40
            ? session.prompt.slice(0, 40) + '...'
            : session.prompt}
        </span>
      </div>
      <div className="card__body">
        <span className="card__meta">{session.status}</span>
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
});
