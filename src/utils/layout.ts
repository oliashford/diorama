import type { Node } from '@xyflow/react';
import type { Session } from '../types';

export type LayoutAlgorithm = 'grid' | 'byBranch' | 'byStatus';

interface LayoutOptions {
  gapX: number;
  gapY: number;
  cardWidth: number;
  cardHeight: number;
  originX: number;
  originY: number;
}

const DEFAULT_OPTIONS: LayoutOptions = {
  gapX: 40,
  gapY: 40,
  cardWidth: 280,
  cardHeight: 160,
  originX: 100,
  originY: 100,
};

function gridLayout(
  nodes: Node[],
  _sessions: Record<string, Session>,
  opts: LayoutOptions,
): Record<string, { x: number; y: number }> {
  const positions: Record<string, { x: number; y: number }> = {};
  const cols = 3;
  const stepX = opts.cardWidth + opts.gapX;
  const stepY = opts.cardHeight + opts.gapY;

  nodes.forEach((node, i) => {
    positions[node.id] = {
      x: opts.originX + (i % cols) * stepX,
      y: opts.originY + Math.floor(i / cols) * stepY,
    };
  });

  return positions;
}

function byBranchLayout(
  nodes: Node[],
  sessions: Record<string, Session>,
  opts: LayoutOptions,
): Record<string, { x: number; y: number }> {
  const positions: Record<string, { x: number; y: number }> = {};
  const stepX = opts.cardWidth + opts.gapX;
  const stepY = opts.cardHeight + opts.gapY;

  // Group session nodes by branch
  const groups: Record<string, Node[]> = {};
  const nonSessionNodes: Node[] = [];

  for (const node of nodes) {
    const session = sessions[node.id];
    if (session) {
      const branch = session.gitBranch ?? 'unknown';
      if (!groups[branch]) groups[branch] = [];
      groups[branch].push(node);
    } else {
      nonSessionNodes.push(node);
    }
  }

  // Sort groups by branch name
  const branchNames = Object.keys(groups).sort();

  let col = 0;
  for (const branch of branchNames) {
    const branchNodes = groups[branch].sort(
      (a, b) => (sessions[a.id]?.startedAt ?? 0) - (sessions[b.id]?.startedAt ?? 0),
    );
    branchNodes.forEach((node, row) => {
      positions[node.id] = {
        x: opts.originX + col * stepX,
        y: opts.originY + row * stepY,
      };
    });
    col++;
  }

  // Place non-session nodes (git card, etc.) after the last column
  nonSessionNodes.forEach((node, i) => {
    positions[node.id] = {
      x: opts.originX + col * stepX,
      y: opts.originY + i * stepY,
    };
  });

  return positions;
}

function byStatusLayout(
  nodes: Node[],
  sessions: Record<string, Session>,
  opts: LayoutOptions,
): Record<string, { x: number; y: number }> {
  const positions: Record<string, { x: number; y: number }> = {};
  const stepX = opts.cardWidth + opts.gapX;
  const stepY = opts.cardHeight + opts.gapY;

  // Group: active (left), completed (center), error (right), other (far right)
  const groups: Record<string, Node[]> = {
    active: [],
    completed: [],
    error: [],
    other: [],
  };

  for (const node of nodes) {
    const session = sessions[node.id];
    if (!session) {
      groups.other.push(node);
    } else if (session.status === 'error') {
      groups.error.push(node);
    } else if (session.status === 'done' || session.status === 'cancelled') {
      groups.completed.push(node);
    } else {
      groups.active.push(node);
    }
  }

  const columnOrder = ['active', 'completed', 'error', 'other'] as const;
  let col = 0;

  for (const group of columnOrder) {
    const groupNodes = groups[group];
    if (groupNodes.length === 0) continue;

    groupNodes.forEach((node, row) => {
      positions[node.id] = {
        x: opts.originX + col * stepX,
        y: opts.originY + row * stepY,
      };
    });
    col++;
  }

  return positions;
}

export function computeLayout(
  algorithm: LayoutAlgorithm,
  nodes: Node[],
  sessions: Record<string, Session>,
  options?: Partial<LayoutOptions>,
): Record<string, { x: number; y: number }> {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  switch (algorithm) {
    case 'grid':
      return gridLayout(nodes, sessions, opts);
    case 'byBranch':
      return byBranchLayout(nodes, sessions, opts);
    case 'byStatus':
      return byStatusLayout(nodes, sessions, opts);
  }
}
