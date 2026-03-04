import { useEffect, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { invoke } from '@tauri-apps/api/core';
import { Canvas } from './canvas';
import { ProjectSetup } from './components/ProjectSetup';
import { PromptInput } from './components/PromptInput';
import { useSessionEvents } from './hooks/useSessionEvents';
import { useGitEvents } from './hooks/useGitEvents';
import { useCanvasPersistence } from './hooks/useCanvasPersistence';
import { useWorkspaceStore } from './store/workspace';
import './styles.css';

function App() {
  const projectRoot = useWorkspaceStore((s) => s.projectRoot);
  const setProjectRoot = useWorkspaceStore((s) => s.setProjectRoot);
  const [loading, setLoading] = useState(true);

  // Restore saved project root on startup
  useEffect(() => {
    invoke<string | null>('workspace_load_saved')
      .then((saved) => {
        if (saved) {
          setProjectRoot(saved);
        }
      })
      .catch(() => {
        // No saved workspace, show project setup
      })
      .finally(() => setLoading(false));
  }, [setProjectRoot]);

  // Wire up IPC event listeners
  useSessionEvents();
  useGitEvents();
  useCanvasPersistence();

  if (loading) {
    return null;
  }

  if (!projectRoot) {
    return <ProjectSetup />;
  }

  return (
    <div className="app">
      <ReactFlowProvider>
        <Canvas />
        <PromptInput />
      </ReactFlowProvider>
    </div>
  );
}

export default App;
