import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  type OnNodesChange,
  type OnEdgesChange,
  applyNodeChanges,
  applyEdgeChanges,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useCanvasStore } from '../store/canvas';
import { nodeTypes } from '../cards';

export function Canvas() {
  const nodes = useCanvasStore((s) => s.nodes);
  const edges = useCanvasStore((s) => s.edges);
  const setNodes = useCanvasStore((s) => s.setNodes);
  const setEdges = useCanvasStore((s) => s.setEdges);
  const setViewport = useCanvasStore((s) => s.setViewport);

  const onNodesChange: OnNodesChange = (changes) => {
    setNodes(applyNodeChanges(changes, nodes));
  };

  const onEdgesChange: OnEdgesChange = (changes) => {
    setEdges(applyEdgeChanges(changes, edges));
  };

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onViewportChange={setViewport}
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
