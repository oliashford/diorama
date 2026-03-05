import { useState, useCallback } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useTemplatesStore } from '../store/templates';
import { TemplateEditor } from './TemplateEditor';
import type { SessionTemplate } from '../types';

export function TemplateSidebar() {
  const templates = useTemplatesStore((s) => s.templates);
  const addTemplate = useTemplatesStore((s) => s.addTemplate);
  const updateTemplate = useTemplatesStore((s) => s.updateTemplate);
  const removeTemplate = useTemplatesStore((s) => s.removeTemplate);
  const incrementLaunchCount = useTemplatesStore((s) => s.incrementLaunchCount);

  const [collapsed, setCollapsed] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<SessionTemplate | undefined>();

  const templateList = Object.values(templates).sort((a, b) => b.updatedAt - a.updatedAt);

  const handleLaunch = useCallback(
    async (template: SessionTemplate) => {
      try {
        await invoke('session_create', { prompt: template.prompt });
        incrementLaunchCount(template.id);
      } catch (err) {
        console.error('Failed to launch template:', err);
      }
    },
    [incrementLaunchCount],
  );

  const handleCreate = useCallback(() => {
    setEditingTemplate(undefined);
    setEditorOpen(true);
  }, []);

  const handleEdit = useCallback((template: SessionTemplate) => {
    setEditingTemplate(template);
    setEditorOpen(true);
  }, []);

  const handleSave = useCallback(
    (data: { name: string; prompt: string; description: string; color: string | null }) => {
      if (editingTemplate) {
        updateTemplate(editingTemplate.id, data);
      } else {
        const now = Date.now();
        addTemplate({
          id: crypto.randomUUID(),
          ...data,
          createdAt: now,
          updatedAt: now,
          launchCount: 0,
        });
      }
      setEditorOpen(false);
      setEditingTemplate(undefined);
    },
    [editingTemplate, addTemplate, updateTemplate],
  );

  // Don't render anything if no templates and collapsed
  if (collapsed && templateList.length === 0) {
    return null;
  }

  return (
    <>
      <div className={`template-sidebar ${collapsed ? 'template-sidebar--collapsed' : ''}`}>
        <button
          className="template-sidebar__toggle"
          onClick={() => setCollapsed((c) => !c)}
          title={collapsed ? 'Show templates' : 'Hide templates'}
        >
          {collapsed ? '\u25B6' : '\u25C0'}
        </button>

        {!collapsed && (
          <div className="template-sidebar__content">
            <div className="template-sidebar__header">
              <span className="template-sidebar__title">Templates</span>
              <button className="template-sidebar__add" onClick={handleCreate} title="New template">
                +
              </button>
            </div>

            {templateList.length === 0 ? (
              <div className="template-sidebar__empty">
                No templates yet
              </div>
            ) : (
              <div className="template-sidebar__list">
                {templateList.map((t) => (
                  <div key={t.id} className="template-sidebar__item">
                    <div
                      className="template-sidebar__color-bar"
                      style={{ background: t.color ?? 'var(--color-accent)' }}
                    />
                    <div className="template-sidebar__item-info">
                      <span className="template-sidebar__item-name">{t.name}</span>
                      {t.description && (
                        <span className="template-sidebar__item-desc">{t.description}</span>
                      )}
                    </div>
                    <div className="template-sidebar__item-actions">
                      <button
                        className="template-sidebar__item-btn"
                        onClick={() => handleLaunch(t)}
                        title="Launch"
                      >
                        &#9654;
                      </button>
                      <button
                        className="template-sidebar__item-btn"
                        onClick={() => handleEdit(t)}
                        title="Edit"
                      >
                        &#9998;
                      </button>
                      <button
                        className="template-sidebar__item-btn template-sidebar__item-btn--delete"
                        onClick={() => removeTemplate(t.id)}
                        title="Delete"
                      >
                        &#10005;
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {editorOpen && (
        <TemplateEditor
          template={editingTemplate}
          onSave={handleSave}
          onClose={() => {
            setEditorOpen(false);
            setEditingTemplate(undefined);
          }}
        />
      )}
    </>
  );
}
