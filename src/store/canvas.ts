import { create } from 'zustand';
import type { Node, Edge, Viewport } from '@xyflow/react';

interface CanvasState {
  nodes: Node[];
  edges: Edge[];
  viewport: Viewport;
  /** Replace all nodes */
  setNodes: (nodes: Node[]) => void;
  /** Replace all edges */
  setEdges: (edges: Edge[]) => void;
  /** Update nodes via a callback (for React Flow's onNodesChange) */
  onNodesChange: (changes: Node[]) => void;
  /** Update edges via a callback (for React Flow's onEdgesChange) */
  onEdgesChange: (changes: Edge[]) => void;
  /** Set viewport (for React Flow's onViewportChange) */
  setViewport: (viewport: Viewport) => void;
  /** Add a single node */
  addNode: (node: Node) => void;
  /** Remove a node by id */
  removeNode: (id: string) => void;
}

export const useCanvasStore = create<CanvasState>((set) => ({
  nodes: [],
  edges: [],
  viewport: { x: 0, y: 0, zoom: 1 },

  setNodes: (nodes) => set({ nodes }),

  setEdges: (edges) => set({ edges }),

  onNodesChange: (nodes) => set({ nodes }),

  onEdgesChange: (edges) => set({ edges }),

  setViewport: (viewport) => set({ viewport }),

  addNode: (node) =>
    set((state) => ({
      nodes: [...state.nodes, node],
    })),

  removeNode: (id) =>
    set((state) => ({
      nodes: state.nodes.filter((n) => n.id !== id),
      edges: state.edges.filter((e) => e.source !== id && e.target !== id),
    })),
}));
