import { create } from 'zustand';

export interface PaletteCommand {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  action: () => void;
}

interface CommandPaletteState {
  isOpen: boolean;
  commands: PaletteCommand[];
  open: () => void;
  close: () => void;
  toggle: () => void;
  registerCommands: (commands: PaletteCommand[]) => void;
  unregisterCommands: (ids: string[]) => void;
}

export const useCommandPaletteStore = create<CommandPaletteState>((set) => ({
  isOpen: false,
  commands: [],

  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  toggle: () => set((s) => ({ isOpen: !s.isOpen })),

  registerCommands: (commands) =>
    set((state) => {
      const existingIds = new Set(state.commands.map((c) => c.id));
      const newCommands = commands.filter((c) => !existingIds.has(c.id));
      return { commands: [...state.commands, ...newCommands] };
    }),

  unregisterCommands: (ids) =>
    set((state) => ({
      commands: state.commands.filter((c) => !ids.includes(c.id)),
    })),
}));
