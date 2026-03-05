import { useState, useCallback, useEffect, useRef } from 'react';
import { useCommandPaletteStore } from '../store/commandPalette';
import type { PaletteCommand } from '../store/commandPalette';

export function CommandPalette() {
  const isOpen = useCommandPaletteStore((s) => s.isOpen);
  const commands = useCommandPaletteStore((s) => s.commands);
  const close = useCommandPaletteStore((s) => s.close);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<Element | null>(null);

  const filtered = query
    ? commands.filter((c) => c.label.toLowerCase().includes(query.toLowerCase()))
    : commands;

  // Focus management
  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement;
      setQuery('');
      setActiveIndex(0);
      // Small delay to ensure DOM is rendered
      requestAnimationFrame(() => inputRef.current?.focus());
    } else {
      if (previousFocusRef.current instanceof HTMLElement) {
        previousFocusRef.current.focus();
      }
      previousFocusRef.current = null;
    }
  }, [isOpen]);

  // Reset active index when filter changes
  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const executeCommand = useCallback(
    (command: PaletteCommand) => {
      close();
      // Defer action to after close animation
      requestAnimationFrame(() => command.action());
    },
    [close],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(i + 1, filtered.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(i - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filtered[activeIndex]) {
          executeCommand(filtered[activeIndex]);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    },
    [filtered, activeIndex, executeCommand, close],
  );

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) close();
    },
    [close],
  );

  if (!isOpen) return null;

  return (
    <div className="command-palette__backdrop" onClick={handleBackdropClick}>
      <div className="command-palette" onKeyDown={handleKeyDown}>
        <input
          ref={inputRef}
          className="command-palette__input"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Type a command..."
        />
        <div className="command-palette__list">
          {filtered.length === 0 ? (
            <div className="command-palette__empty">No matching commands</div>
          ) : (
            filtered.map((cmd, i) => (
              <button
                key={cmd.id}
                className={`command-palette__item ${i === activeIndex ? 'command-palette__item--active' : ''}`}
                onClick={() => executeCommand(cmd)}
                onMouseEnter={() => setActiveIndex(i)}
              >
                <span className="command-palette__item-label">{cmd.label}</span>
                {cmd.shortcut && (
                  <span className="command-palette__shortcut">{cmd.shortcut}</span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
