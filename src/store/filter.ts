import { create } from 'zustand';
import { useSessionsStore } from './sessions';

interface FilterState {
  searchText: string;
  statusFilter: Set<string> | null;
  dimmedSessionIds: Set<string>;
  setSearchText: (text: string) => void;
  toggleStatusFilter: (status: string) => void;
  clearFilters: () => void;
  recomputeDimmed: () => void;
}

export const useFilterStore = create<FilterState>((set, get) => ({
  searchText: '',
  statusFilter: null,
  dimmedSessionIds: new Set(),

  setSearchText: (text) => {
    set({ searchText: text });
    get().recomputeDimmed();
  },

  toggleStatusFilter: (status) => {
    const current = get().statusFilter;
    let next: Set<string> | null;
    if (!current) {
      next = new Set([status]);
    } else if (current.has(status)) {
      const copy = new Set(current);
      copy.delete(status);
      next = copy.size === 0 ? null : copy;
    } else {
      next = new Set(current).add(status);
    }
    set({ statusFilter: next });
    get().recomputeDimmed();
  },

  clearFilters: () => {
    set({ searchText: '', statusFilter: null, dimmedSessionIds: new Set() });
  },

  recomputeDimmed: () => {
    const { searchText, statusFilter } = get();
    const sessions = useSessionsStore.getState().sessions;
    const dimmed = new Set<string>();
    const query = searchText.toLowerCase();

    for (const session of Object.values(sessions)) {
      let matches = true;

      if (query) {
        const inPrompt = session.prompt.toLowerCase().includes(query);
        const inOutput = session.outputText.toLowerCase().includes(query);
        const inBranch = session.gitBranch?.toLowerCase().includes(query) ?? false;
        matches = inPrompt || inOutput || inBranch;
      }

      if (matches && statusFilter) {
        matches = statusFilter.has(session.status);
      }

      if (!matches) {
        dimmed.add(session.id);
      }
    }

    set({ dimmedSessionIds: dimmed });
  },
}));
