import { useState, useCallback } from 'react';
import type { SessionTemplate } from '../types';

interface TemplateEditorProps {
  template?: SessionTemplate;
  onSave: (data: { name: string; prompt: string; description: string; color: string | null }) => void;
  onClose: () => void;
}

export function TemplateEditor({ template, onSave, onClose }: TemplateEditorProps) {
  const [name, setName] = useState(template?.name ?? '');
  const [prompt, setPrompt] = useState(template?.prompt ?? '');
  const [description, setDescription] = useState(template?.description ?? '');
  const [color, setColor] = useState(template?.color ?? '#6366f1');

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) onClose();
    },
    [onClose],
  );

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!name.trim() || !prompt.trim()) return;
      onSave({ name: name.trim(), prompt: prompt.trim(), description: description.trim(), color });
    },
    [name, prompt, description, color, onSave],
  );

  return (
    <div className="settings-backdrop" onClick={handleBackdropClick}>
      <div className="template-editor">
        <div className="template-editor__header">
          <h2 className="template-editor__title">
            {template ? 'Edit Template' : 'New Template'}
          </h2>
          <button className="settings-panel__close" onClick={onClose}>
            &#10005;
          </button>
        </div>

        <form className="template-editor__body" onSubmit={handleSubmit}>
          <div className="template-editor__field">
            <label className="template-editor__label">Name</label>
            <input
              className="template-editor__input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Run Tests"
              autoFocus
            />
          </div>

          <div className="template-editor__field">
            <label className="template-editor__label">Prompt</label>
            <textarea
              className="template-editor__textarea"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="The prompt to send to Claude..."
              rows={4}
            />
          </div>

          <div className="template-editor__field">
            <label className="template-editor__label">Description (optional)</label>
            <input
              className="template-editor__input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description for the sidebar"
            />
          </div>

          <div className="template-editor__field">
            <label className="template-editor__label">Color</label>
            <input
              className="settings-color"
              type="color"
              value={color ?? '#6366f1'}
              onChange={(e) => setColor(e.target.value)}
            />
          </div>

          <div className="template-editor__actions">
            <button type="button" className="confirm-modal__button confirm-modal__button--cancel" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="template-editor__save"
              disabled={!name.trim() || !prompt.trim()}
            >
              {template ? 'Save Changes' : 'Create Template'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
