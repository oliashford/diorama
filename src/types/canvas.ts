/** Types of custom nodes on the canvas */
export type CardNodeType = 'session' | 'git' | 'fileGroup';

/** Persisted canvas layout for a project */
export interface CanvasLayout {
  /** React Flow node positions keyed by node id */
  nodePositions: Record<string, { x: number; y: number }>;
  /** Viewport state (pan/zoom) */
  viewport: {
    x: number;
    y: number;
    zoom: number;
  };
}
