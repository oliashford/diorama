import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  type OnNodesChange,
  type OnEdgesChange,
  type Node,
  applyNodeChanges,
  applyEdgeChanges,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useCallback, useRef, useState } from 'react';
import { useCanvasStore } from '../store/canvas';
import { useCanvasHistoryStore } from '../store/canvasHistory';
import { useSessionsStore } from '../store/sessions';
import { nodeTypes } from '../cards';
import { exportCanvasAsPng } from '../utils/canvasExport';
import { computeLayout, type LayoutAlgorithm } from '../utils/layout';

export function Canvas() {
  const nodes = useCanvasStore((s) => s.nodes);
  const edges = useCanvasStore((s) => s.edges);
  const setNodes = useCanvasStore((s) => s.setNodes);
  const setEdges = useCanvasStore((s) => s.setEdges);
  const setViewport = useCanvasStore((s) => s.setViewport);
  const pushSnapshot = useCanvasHistoryStore((s) => s.pushSnapshot);
  const sessions = useSessionsStore((s) => s.sessions);

  const preDragPositions = useRef<Record<string, { x: number; y: number }>>({});
  const [layoutMenuOpen, setLayoutMenuOpen] = useState(false);

  const onNodesChange: OnNodesChange = (changes) => {
    setNodes(applyNodeChanges(changes, nodes));
  };

  const onEdgesChange: OnEdgesChange = (changes) => {
    setEdges(applyEdgeChanges(changes, edges));
  };

  const onNodeDragStart = useCallback((_event: React.MouseEvent, _node: Node, draggedNodes: Node[]) => {
    const positions: Record<string, { x: number; y: number }> = {};
    for (const n of draggedNodes) {
      positions[n.id] = { x: n.position.x, y: n.position.y };
    }
    preDragPositions.current = positions;
  }, []);

  const onNodeDragStop = useCallback(() => {
    if (Object.keys(preDragPositions.current).length > 0) {
      pushSnapshot({ positions: preDragPositions.current });
      preDragPositions.current = {};
    }
  }, [pushSnapshot]);

  const applyLayout = useCallback((algorithm: LayoutAlgorithm) => {
    // Save current positions for undo
    const currentPositions: Record<string, { x: number; y: number }> = {};
    for (const n of nodes) {
      currentPositions[n.id] = { x: n.position.x, y: n.position.y };
    }
    pushSnapshot({ positions: currentPositions });

    const newPositions = computeLayout(algorithm, nodes, sessions);
    setNodes(nodes.map((n) => newPositions[n.id] ? { ...n, position: newPositions[n.id] } : n));
    setLayoutMenuOpen(false);
  }, [nodes, sessions, pushSnapshot, setNodes]);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onViewportChange={setViewport}
      onNodeDragStart={onNodeDragStart}
      onNodeDragStop={onNodeDragStop}
      nodeTypes={nodeTypes}
      fitView
      proOptions={{ hideAttribution: true }}
    >
      <Background
        variant={BackgroundVariant.Dots}
        gap={24}
        size={1.5}
        color="#c0c0cc"
      />
      <Controls
        showInteractive={false}
        style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
      />
      <div className="canvas-tools">
        <div className="canvas-tools__group">
          <button
            className="canvas-tools__button"
            onClick={() => setLayoutMenuOpen((o) => !o)}
            title="Auto-arrange"
          >
            &#9638;
          </button>
          {layoutMenuOpen && (
            <div className="layout-menu">
              <button className="layout-menu__item" onClick={() => applyLayout('grid')}>
                Grid
              </button>
              <button className="layout-menu__item" onClick={() => applyLayout('byBranch')}>
                By Branch
              </button>
              <button className="layout-menu__item" onClick={() => applyLayout('byStatus')}>
                By Status
              </button>
            </div>
          )}
        </div>
        <button
          className="canvas-tools__button"
          onClick={() => exportCanvasAsPng().catch(console.error)}
          title="Export canvas as PNG"
        >
          &#128247;
        </button>
      </div>
      <MiniMap
        style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
        }}
        maskColor="rgba(245, 245, 247, 0.7)"
        nodeColor="var(--color-accent)"
      />
    </ReactFlow>
  );
}
