import { useEffect } from 'react';
import { listen } from '@tauri-apps/api/event';
import { useSessionsStore } from '../store/sessions';
import { useCanvasStore } from '../store/canvas';
import { useGitStore } from '../store/git';
import type { Node, Edge } from '@xyflow/react';
import type {
  SessionInitEvent,
  SessionStreamEvent,
  SessionToolStartEvent,
  SessionToolEndEvent,
  SessionResultEvent,
  SessionSubagentStartEvent,
} from '../types';
import type { Session } from '../types';

/** File-path-like tool names where inputPreview contains a file path. */
const FILE_TOOLS = new Set(['Read', 'Write', 'Edit', 'Glob', 'Grep', 'NotebookEdit']);

/**
 * Subscribe to all session IPC events and update the Zustand stores.
 * Should be mounted once at the app level.
 */
export function useSessionEvents() {
  useEffect(() => {
    const unlisteners: Array<() => void> = [];

    // session:init — new session created or follow-up started
    listen<SessionInitEvent>('session:init', (e) => {
      const { sessionId, prompt, workingDirectory, cliSessionId } = e.payload;
      const store = useSessionsStore.getState();
      const existing = store.sessions[sessionId];

      if (existing) {
        // Follow-up on existing session — don't create a new node
        store.updateSession(sessionId, {
          status: 'starting',
          finishedAt: null,
          error: null,
          currentTool: null,
        });
        if (cliSessionId) {
          store.updateSession(sessionId, { cliSessionId });
        }
        // Add a new assistant turn for the follow-up response
        store.addTurn(sessionId, {
          role: 'assistant',
          content: '',
          timestamp: Date.now(),
          toolInvocations: [],
        });
      } else {
        // New session
        const gitState = useGitStore.getState().gitState;

        const session: Session = {
          id: sessionId,
          prompt,
          status: 'starting',
          workingDirectory,
          startedAt: Date.now(),
          finishedAt: null,
          parentSessionId: null,
          cliSessionId: cliSessionId ?? null,
          currentTool: null,
          outputText: '',
          turns: [
            { role: 'user', content: prompt, timestamp: Date.now(), toolInvocations: [] },
            { role: 'assistant', content: '', timestamp: Date.now(), toolInvocations: [] },
          ],
          error: null,
          costUsd: null,
          totalTokens: null,
          durationMs: null,
          filesTouched: [],
          gitBranch: gitState?.branch ?? null,
        };

        store.addSession(session);

        // Add a node to the canvas
        const existingNodes = useCanvasStore.getState().nodes;
        const offset = existingNodes.length;
        const node: Node = {
          id: sessionId,
          type: 'session',
          position: {
            x: 100 + (offset % 3) * 320,
            y: 100 + Math.floor(offset / 3) * 200,
          },
          data: { sessionId },
        };
        useCanvasStore.getState().addNode(node);
      }
    }).then((fn) => unlisteners.push(fn));

    // session:stream — streaming text/status updates
    listen<SessionStreamEvent>('session:stream', (e) => {
      const { sessionId, kind, text } = e.payload;

      if (kind === 'cli_session_id' && text) {
        // Capture the CLI session ID for --resume support
        useSessionsStore.getState().updateSession(sessionId, { cliSessionId: text });
      } else if (kind === 'system_init') {
        useSessionsStore.getState().updateStatus(sessionId, 'thinking');
      } else if (kind === 'text' && text) {
        useSessionsStore.getState().updateSession(sessionId, { status: 'thinking' });
        useSessionsStore.getState().appendOutput(sessionId, text);
      }
    }).then((fn) => unlisteners.push(fn));

    // session:tool-start — track files touched + update edges
    listen<SessionToolStartEvent>('session:tool-start', (e) => {
      const { sessionId, toolName, inputPreview } = e.payload;
      const store = useSessionsStore.getState();

      store.updateSession(sessionId, {
        status: 'tool_use',
        currentTool: toolName,
      });

      // Add tool invocation to the current turn
      store.addToolInvocation(sessionId, {
        toolName,
        inputPreview,
        success: null,
      });

      // Track file paths from file-related tools
      if (FILE_TOOLS.has(toolName) && inputPreview) {
        try {
          const input = JSON.parse(inputPreview);
          const filePath = input.file_path || input.path || input.pattern;
          if (typeof filePath === 'string') {
            store.addFileTouched(sessionId, filePath);
            updateFileEdges();
          }
        } catch {
          // inputPreview might not be valid JSON
        }
      }
    }).then((fn) => unlisteners.push(fn));

    // session:tool-end
    listen<SessionToolEndEvent>('session:tool-end', (e) => {
      const { sessionId, success } = e.payload;
      const store = useSessionsStore.getState();
      store.updateSession(sessionId, {
        status: 'thinking',
        currentTool: null,
      });
      store.updateLastToolSuccess(sessionId, success);
    }).then((fn) => unlisteners.push(fn));

    // session:result — session finished
    listen<SessionResultEvent>('session:result', (e) => {
      const { sessionId, success, error, costUsd, totalTokens, durationMs } = e.payload;
      useSessionsStore.getState().updateSession(sessionId, {
        status: success ? 'done' : 'error',
        finishedAt: Date.now(),
        error: error ?? null,
        costUsd: costUsd ?? null,
        totalTokens: totalTokens ?? null,
        durationMs: durationMs ?? null,
        currentTool: null,
      });
    }).then((fn) => unlisteners.push(fn));

    // session:subagent-start — draw parent→child edge
    listen<SessionSubagentStartEvent>('session:subagent-start', (e) => {
      const { parentSessionId, childSessionId } = e.payload;

      const store = useSessionsStore.getState();
      if (store.sessions[childSessionId]) {
        store.updateSession(childSessionId, { parentSessionId });
      }

      const edgeId = `subagent-edge-${parentSessionId}-${childSessionId}`;
      const currentEdges = useCanvasStore.getState().edges;
      if (!currentEdges.some((e) => e.id === edgeId)) {
        useCanvasStore.getState().setEdges([
          ...currentEdges,
          {
            id: edgeId,
            source: parentSessionId,
            target: childSessionId,
            type: 'default',
            animated: true,
            style: { stroke: 'var(--color-accent)', strokeWidth: 1.5, opacity: 0.7 },
          },
        ]);
      }
    }).then((fn) => unlisteners.push(fn));

    return () => {
      unlisteners.forEach((fn) => fn());
    };
  }, []);
}

/**
 * Compute edges between sessions that share files and update the canvas store.
 */
function updateFileEdges() {
  const sessions = useSessionsStore.getState().sessions;
  const sessionList = Object.values(sessions);
  const edges: Edge[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < sessionList.length; i++) {
    for (let j = i + 1; j < sessionList.length; j++) {
      const a = sessionList[i];
      const b = sessionList[j];
      const shared = a.filesTouched.some((f) => b.filesTouched.includes(f));
      if (shared) {
        const edgeId = `file-edge-${a.id}-${b.id}`;
        if (!seen.has(edgeId)) {
          seen.add(edgeId);
          edges.push({
            id: edgeId,
            source: a.id,
            target: b.id,
            type: 'default',
            animated: true,
            style: { stroke: 'var(--color-border-active)', strokeWidth: 1, opacity: 0.5 },
          });
        }
      }
    }
  }

  const currentEdges = useCanvasStore.getState().edges;
  const nonFileEdges = currentEdges.filter((e) => !e.id.startsWith('file-edge-'));
  useCanvasStore.getState().setEdges([...nonFileEdges, ...edges]);
}
