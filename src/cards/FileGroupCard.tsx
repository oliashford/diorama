import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';

type FileGroupCardData = {
  label: string;
  files: string[];
};

export const FileGroupCard = memo(function FileGroupCard({ data }: NodeProps) {
  const { label, files } = data as FileGroupCardData;

  return (
    <div className="card card--file-group">
      <Handle type="target" position={Position.Left} />
      <div className="card__header">
        <span className="card__title">{label}</span>
      </div>
      <div className="card__body">
        {files.map((file) => (
          <span key={file} className="card__file">{file}</span>
        ))}
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
});
