import { useEffect, useState, useMemo, useCallback } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { invoke } from '@tauri-apps/api/core';
import { Canvas } from './canvas';
import { ProjectSetup } from './components/ProjectSetup';
import { PromptInput } from './components/PromptInput';
import { ProjectSwitcher } from './components/ProjectSwitcher';
import { FilterBar } from './components/FilterBar';
import { SettingsPanel } from './panels/SettingsPanel';
import { CostDashboard } from './panels/CostDashboard';
import { CommandPalette } from './components/CommandPalette';
import { TemplateSidebar } from './components/TemplateSidebar';
import { useCommandPaletteStore } from './store/commandPalette';
import { useCanvasHistoryStore } from './store/canvasHistory';
import { useSessionsStore } from './store/sessions';
import { exportCanvasAsPng } from './utils/canvasExport';
import { computeLayout } from './utils/layout';
import { useCanvasStore } from './store/canvas';
import { useHotkeys, formatShortcut } from './hooks/useHotkeys';
import type { HotkeyBinding } from './hooks/useHotkeys';
import { useSessionEvents } from './hooks/useSessionEvents';
import { useGitEvents } from './hooks/useGitEvents';
import { useCanvasPersistence } from './hooks/useCanvasPersistence';
import { usePreferencesPersistence } from './hooks/usePreferencesPersistence';
import { useSessionPersistence } from './hooks/useSessionPersistence';
import { useTemplatePersistence } from './hooks/useTemplatePersistence';
import { useWorkspaceStore } from './store/workspace';
import type { WorkspaceConfig } from './types';
import './styles.css';

function App() {
  const projectRoot = useWorkspaceStore((s) => s.projectRoot);
  const setProjectRoot = useWorkspaceStore((s) => s.setProjectRoot);
  const setRecentProjects = useWorkspaceStore((s) => s.setRecentProjects);
  const [loading, setLoading] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [costDashboardOpen, setCostDashboardOpen] = useState(false);

  const togglePalette = useCommandPaletteStore((s) => s.toggle);
  const closePalette = useCommandPaletteStore((s) => s.close);
  const registerCommands = useCommandPaletteStore((s) => s.registerCommands);

  const canvasNodes = useCanvasStore((s) => s.nodes);
  const setCanvasNodes = useCanvasStore((s) => s.setNodes);
  const sessions = useSessionsStore((s) => s.sessions);
  const historyUndo = useCanvasHistoryStore((s) => s.undo);
  const historyRedo = useCanvasHistoryStore((s) => s.redo);

  const handleUndo = useCallback(() => {
    const snapshot = historyUndo();
    if (!snapshot) return;
    // Save current positions to redo stack
    const currentPositions: Record<string, { x: number; y: number }> = {};
    for (const node of canvasNodes) {
      if (snapshot.positions[node.id]) {
        currentPositions[node.id] = { x: node.position.x, y: node.position.y };
      }
    }
    useCanvasHistoryStore.setState((s) => ({
      redoStack: [...s.redoStack, { positions: currentPositions }],
    }));
    // Apply snapshot positions
    setCanvasNodes(
      canvasNodes.map((n) =>
        snapshot.positions[n.id] ? { ...n, position: snapshot.positions[n.id] } : n,
      ),
    );
  }, [historyUndo, canvasNodes, setCanvasNodes]);

  const handleRedo = useCallback(() => {
    const snapshot = historyRedo();
    if (!snapshot) return;
    // Save current positions to undo stack (without clearing redo)
    const currentPositions: Record<string, { x: number; y: number }> = {};
    for (const node of canvasNodes) {
      if (snapshot.positions[node.id]) {
        currentPositions[node.id] = { x: node.position.x, y: node.position.y };
      }
    }
    useCanvasHistoryStore.setState((s) => ({
      undoStack: [...s.undoStack, { positions: currentPositions }],
    }));
    setCanvasNodes(
      canvasNodes.map((n) =>
        snapshot.positions[n.id] ? { ...n, position: snapshot.positions[n.id] } : n,
      ),
    );
  }, [historyRedo, canvasNodes, setCanvasNodes]);

  const closeAllPanels = useCallback(() => {
    setSettingsOpen(false);
    setCostDashboardOpen(false);
    closePalette();
  }, [closePalette]);

  const focusPrompt = useCallback(() => {
    const el = document.querySelector<HTMLInputElement>('.prompt-input__field');
    el?.focus();
  }, []);

  const hotkeyBindings: HotkeyBinding[] = useMemo(() => [
    { keys: 'mod+k', label: 'Command Palette', category: 'general', action: togglePalette, global: true },
    { keys: 'mod+n', label: 'New Session', category: 'session', action: focusPrompt },
    { keys: 'mod+z', label: 'Undo', category: 'canvas', action: handleUndo },
    { keys: 'mod+shift+z', label: 'Redo', category: 'canvas', action: handleRedo },
    { keys: 'escape', label: 'Close Panel', category: 'general', action: closeAllPanels, global: true },
  ], [togglePalette, focusPrompt, handleUndo, handleRedo, closeAllPanels]);

  useHotkeys(hotkeyBindings);

  const applyLayoutFromPalette = useCallback((algorithm: 'grid' | 'byBranch' | 'byStatus') => {
    // Save current positions for undo
    const currentPositions: Record<string, { x: number; y: number }> = {};
    for (const n of canvasNodes) {
      currentPositions[n.id] = { x: n.position.x, y: n.position.y };
    }
    useCanvasHistoryStore.setState((s) => ({
      undoStack: [...s.undoStack, { positions: currentPositions }],
      redoStack: [],
    }));

    const newPositions = computeLayout(algorithm, canvasNodes, sessions);
    setCanvasNodes(canvasNodes.map((n) => newPositions[n.id] ? { ...n, position: newPositions[n.id] } : n));
  }, [canvasNodes, sessions, setCanvasNodes]);

  // Register command palette commands
  useEffect(() => {
    registerCommands([
      { id: 'new-session', label: 'New Session', category: 'Session', shortcut: formatShortcut('mod+n'), action: focusPrompt },
      { id: 'open-settings', label: 'Open Settings', category: 'General', action: () => setSettingsOpen(true) },
      { id: 'open-usage', label: 'Open Usage Dashboard', category: 'General', action: () => setCostDashboardOpen(true) },
      { id: 'undo', label: 'Undo', category: 'Canvas', shortcut: formatShortcut('mod+z'), action: handleUndo },
      { id: 'redo', label: 'Redo', category: 'Canvas', shortcut: formatShortcut('mod+shift+z'), action: handleRedo },
      { id: 'export-canvas', label: 'Export Canvas as PNG', category: 'Canvas', action: () => exportCanvasAsPng().catch(console.error) },
      { id: 'layout-grid', label: 'Auto-arrange: Grid', category: 'Canvas', action: () => applyLayoutFromPalette('grid') },
      { id: 'layout-branch', label: 'Auto-arrange: By Branch', category: 'Canvas', action: () => applyLayoutFromPalette('byBranch') },
      { id: 'layout-status', label: 'Auto-arrange: By Status', category: 'Canvas', action: () => applyLayoutFromPalette('byStatus') },
    ]);
  }, [registerCommands, focusPrompt, handleUndo, handleRedo, applyLayoutFromPalette]);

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
  useTemplatePersistence();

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
        <TemplateSidebar />
        <FilterBar />
        <PromptInput />
        <div className="toolbar-triggers">
          <button
            className="toolbar-trigger"
            onClick={() => setCostDashboardOpen(true)}
            title="Usage"
          >
            &#9776;
          </button>
          <button
            className="toolbar-trigger"
            onClick={() => setSettingsOpen(true)}
            title="Settings"
          >
            &#9881;
          </button>
        </div>
        {settingsOpen && (
          <SettingsPanel onClose={() => setSettingsOpen(false)} />
        )}
        {costDashboardOpen && (
          <CostDashboard onClose={() => setCostDashboardOpen(false)} />
        )}
        <CommandPalette />
      </ReactFlowProvider>
    </div>
  );
}

export default App;
