import type { NodeTypes } from '@xyflow/react';
import { SessionCard } from './SessionCard';
import { GitCard } from './GitCard';
import { FileGroupCard } from './FileGroupCard';

export const nodeTypes: NodeTypes = {
  session: SessionCard,
  git: GitCard,
  fileGroup: FileGroupCard,
};

export { SessionCard, GitCard, FileGroupCard };
