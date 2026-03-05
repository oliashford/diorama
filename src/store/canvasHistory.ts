import { create } from 'zustand';

interface CanvasSnapshot {
  positions: Record<string, { x: number; y: number }>;
}

interface CanvasHistoryState {
  undoStack: CanvasSnapshot[];
  redoStack: CanvasSnapshot[];
  isDragging: boolean;
  setDragging: (dragging: boolean) => void;
  pushSnapshot: (snapshot: CanvasSnapshot) => void;
  undo: () => CanvasSnapshot | null;
  redo: () => CanvasSnapshot | null;
  clear: () => void;
}

const MAX_HISTORY = 50;

export const useCanvasHistoryStore = create<CanvasHistoryState>((set, get) => ({
  undoStack: [],
  redoStack: [],
  isDragging: false,

  setDragging: (dragging) => set({ isDragging: dragging }),

  pushSnapshot: (snapshot) =>
    set((state) => ({
      undoStack: [...state.undoStack.slice(-MAX_HISTORY + 1), snapshot],
      redoStack: [],
    })),

  undo: () => {
    const { undoStack } = get();
    if (undoStack.length === 0) return null;
    const snapshot = undoStack[undoStack.length - 1];
    set((state) => ({
      undoStack: state.undoStack.slice(0, -1),
    }));
    return snapshot;
  },

  redo: () => {
    const { redoStack } = get();
    if (redoStack.length === 0) return null;
    const snapshot = redoStack[redoStack.length - 1];
    set((state) => ({
      redoStack: state.redoStack.slice(0, -1),
    }));
    return snapshot;
  },

  clear: () => set({ undoStack: [], redoStack: [] }),
}));
