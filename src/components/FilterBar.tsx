import { useState, useCallback, useRef, useEffect } from 'react';
import { useFilterStore } from '../store/filter';
import { useSessionsStore } from '../store/sessions';

const STATUS_OPTIONS = [
  { value: 'done', label: 'Done' },
  { value: 'error', label: 'Error' },
  { value: 'cancelled', label: 'Cancelled' },
] as const;

export function FilterBar() {
  const searchText = useFilterStore((s) => s.searchText);
  const statusFilter = useFilterStore((s) => s.statusFilter);
  const setSearchText = useFilterStore((s) => s.setSearchText);
  const toggleStatusFilter = useFilterStore((s) => s.toggleStatusFilter);
  const clearFilters = useFilterStore((s) => s.clearFilters);
  const recomputeDimmed = useFilterStore((s) => s.recomputeDimmed);

  const [localSearch, setLocalSearch] = useState(searchText);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hasFilters = searchText !== '' || statusFilter !== null;

  // Check if there are any completed sessions
  const hasCompletedSessions = useSessionsStore((s) =>
    Object.values(s.sessions).some(
      (session) => session.status === 'done' || session.status === 'error' || session.status === 'cancelled'
    )
  );

  // Recompute when sessions change
  useEffect(() => {
    if (!hasFilters) return;
    const unsub = useSessionsStore.subscribe(() => {
      recomputeDimmed();
    });
    return unsub;
  }, [hasFilters, recomputeDimmed]);

  // Debounced search
  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setLocalSearch(value);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setSearchText(value);
    }, 200);
  }, [setSearchText]);

  const handleClear = useCallback(() => {
    setLocalSearch('');
    clearFilters();
  }, [clearFilters]);

  if (!hasCompletedSessions) return null;

  return (
    <div className="filter-bar">
      <input
        className="filter-bar__search nodrag"
        type="text"
        placeholder="Search sessions..."
        value={localSearch}
        onChange={handleSearchChange}
      />
      <div className="filter-bar__statuses">
        {STATUS_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            className={`filter-bar__status-toggle ${statusFilter?.has(opt.value) ? 'filter-bar__status-toggle--active' : ''}`}
            onClick={() => toggleStatusFilter(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>
      {hasFilters && (
        <button className="filter-bar__clear" onClick={handleClear}>
          Clear
        </button>
      )}
    </div>
  );
}
