import { useState, useCallback } from 'react';
import { usePreferencesStore } from '../store/preferences';
import type { SansFontFamily, MonoFontFamily } from '../types';

interface SettingsPanelProps {
  onClose: () => void;
}

type SettingsTab = 'appearance' | 'output';

export function SettingsPanel({ onClose }: SettingsPanelProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('appearance');

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) onClose();
    },
    [onClose],
  );

  return (
    <div className="settings-backdrop" onClick={handleBackdropClick}>
      <div className="settings-panel">
        <div className="settings-panel__header">
          <h2 className="settings-panel__title">Settings</h2>
          <button className="settings-panel__close" onClick={onClose}>
            &#10005;
          </button>
        </div>

        <div className="settings-panel__tabs">
          <button
            className={`settings-panel__tab ${activeTab === 'appearance' ? 'settings-panel__tab--active' : ''}`}
            onClick={() => setActiveTab('appearance')}
          >
            Appearance
          </button>
          <button
            className={`settings-panel__tab ${activeTab === 'output' ? 'settings-panel__tab--active' : ''}`}
            onClick={() => setActiveTab('output')}
          >
            Output
          </button>
        </div>

        <div className="settings-panel__body">
          {activeTab === 'appearance' && <AppearanceTab />}
          {activeTab === 'output' && <OutputTab />}
        </div>
      </div>
    </div>
  );
}

function AppearanceTab() {
  const appearance = usePreferencesStore((s) => s.preferences.appearance);
  const updateAppearance = usePreferencesStore((s) => s.updateAppearance);

  return (
    <>
      {/* Sans font */}
      <div className="settings-row">
        <div className="settings-row__info">
          <span className="settings-row__label">UI Font</span>
          <span className="settings-row__description">Font for labels and text</span>
        </div>
        <div className="settings-row__control">
          <select
            className="settings-select"
            value={appearance.sansFontFamily}
            onChange={(e) => updateAppearance({ sansFontFamily: e.target.value as SansFontFamily })}
          >
            <option value="system">System Default</option>
            <option value="inter">Inter</option>
            <option value="geist">Geist</option>
          </select>
        </div>
      </div>

      {/* Mono font */}
      <div className="settings-row">
        <div className="settings-row__info">
          <span className="settings-row__label">Code Font</span>
          <span className="settings-row__description">Font for code and output</span>
        </div>
        <div className="settings-row__control">
          <select
            className="settings-select"
            value={appearance.monoFontFamily}
            onChange={(e) => updateAppearance({ monoFontFamily: e.target.value as MonoFontFamily })}
          >
            <option value="system">System Default</option>
            <option value="jetbrains-mono">JetBrains Mono</option>
            <option value="fira-code">Fira Code</option>
          </select>
        </div>
      </div>

      {/* Font size */}
      <div className="settings-row">
        <div className="settings-row__info">
          <span className="settings-row__label">Font Size</span>
          <span className="settings-row__description">Base text size for cards</span>
        </div>
        <div className="settings-row__control">
          <input
            type="range"
            className="settings-range"
            min={11}
            max={16}
            step={1}
            value={appearance.fontSize}
            onChange={(e) => updateAppearance({ fontSize: Number(e.target.value) })}
          />
          <span className="settings-range-value">{appearance.fontSize}px</span>
        </div>
      </div>

      <div className="settings-separator" />

      {/* Accent color */}
      <div className="settings-row">
        <div className="settings-row__info">
          <span className="settings-row__label">Accent Color</span>
          <span className="settings-row__description">Primary highlight color</span>
        </div>
        <div className="settings-row__control">
          <input
            type="color"
            className="settings-color"
            value={appearance.accentColor}
            onChange={(e) => updateAppearance({ accentColor: e.target.value })}
          />
        </div>
      </div>

      <div className="settings-separator" />

      {/* Card min width */}
      <div className="settings-row">
        <div className="settings-row__info">
          <span className="settings-row__label">Card Min Width</span>
          <span className="settings-row__description">Minimum card width (px)</span>
        </div>
        <div className="settings-row__control">
          <input
            type="number"
            className="settings-number"
            min={200}
            max={400}
            step={10}
            value={appearance.cardMinWidth}
            onChange={(e) => updateAppearance({ cardMinWidth: clamp(Number(e.target.value), 200, 400) })}
          />
        </div>
      </div>

      {/* Card max width */}
      <div className="settings-row">
        <div className="settings-row__info">
          <span className="settings-row__label">Card Max Width</span>
          <span className="settings-row__description">Maximum card width (px)</span>
        </div>
        <div className="settings-row__control">
          <input
            type="number"
            className="settings-number"
            min={300}
            max={600}
            step={10}
            value={appearance.cardMaxWidth}
            onChange={(e) => updateAppearance({ cardMaxWidth: clamp(Number(e.target.value), 300, 600) })}
          />
        </div>
      </div>
    </>
  );
}

function OutputTab() {
  const renderMarkdown = usePreferencesStore((s) => s.preferences.output.renderMarkdown);
  const updateOutput = usePreferencesStore((s) => s.updateOutput);

  return (
    <>
      <div className="settings-row">
        <div className="settings-row__info">
          <span className="settings-row__label">Render Markdown</span>
          <span className="settings-row__description">
            Format Claude output as markdown with syntax highlighting
          </span>
        </div>
        <div className="settings-row__control">
          <button
            className={`settings-toggle ${renderMarkdown ? 'settings-toggle--active' : ''}`}
            onClick={() => updateOutput({ renderMarkdown: !renderMarkdown })}
          >
            <span className="settings-toggle__knob" />
          </button>
        </div>
      </div>
    </>
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
