import { useEffect, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { invoke } from '@tauri-apps/api/core';
import { Canvas } from './canvas';
import { ProjectSetup } from './components/ProjectSetup';
import { PromptInput } from './components/PromptInput';
import { ProjectSwitcher } from './components/ProjectSwitcher';
import { FilterBar } from './components/FilterBar';
import { SettingsPanel } from './panels/SettingsPanel';
import { useSessionEvents } from './hooks/useSessionEvents';
import { useGitEvents } from './hooks/useGitEvents';
import { useCanvasPersistence } from './hooks/useCanvasPersistence';
import { usePreferencesPersistence } from './hooks/usePreferencesPersistence';
import { useSessionPersistence } from './hooks/useSessionPersistence';
import { useWorkspaceStore } from './store/workspace';
import type { WorkspaceConfig } from './types';
import './styles.css';

function App() {
  const projectRoot = useWorkspaceStore((s) => s.projectRoot);
  const setProjectRoot = useWorkspaceStore((s) => s.setProjectRoot);
  const setRecentProjects = useWorkspaceStore((s) => s.setRecentProjects);
  const [loading, setLoading] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Restore saved workspace config on startup
  useEffect(() => {
    invoke<string>('workspace_load_saved')
      .then((json) => {
        try {
          const config: WorkspaceConfig = JSON.parse(json);
          if (config.currentProject) {
            setProjectRoot(config.currentProject);
          }
          if (config.recentProjects) {
            setRecentProjects(config.recentProjects);
          }
        } catch {
          // Invalid JSON, ignore
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [setProjectRoot, setRecentProjects]);

  // Wire up IPC event listeners
  useSessionEvents();
  useGitEvents();
  useCanvasPersistence();
  usePreferencesPersistence();
  useSessionPersistence();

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
        <ProjectSwitcher />
        <FilterBar />
        <PromptInput />
        <button
          className="settings-trigger"
          onClick={() => setSettingsOpen(true)}
          title="Settings"
        >
          &#9881;
        </button>
        {settingsOpen && (
          <SettingsPanel onClose={() => setSettingsOpen(false)} />
        )}
      </ReactFlowProvider>
    </div>
  );
}

export default App;
