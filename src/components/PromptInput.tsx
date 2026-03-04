import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';

export function PromptInput() {
  const [prompt, setPrompt] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await invoke('session_create', { prompt: trimmed });
      setPrompt('');
    } catch (err) {
      console.error('Failed to create session:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="prompt-input" onSubmit={handleSubmit}>
      <input
        className="prompt-input__field"
        type="text"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="Ask Claude to do something..."
        disabled={isSubmitting}
        autoFocus
      />
      <button
        className="prompt-input__submit"
        type="submit"
        disabled={!prompt.trim() || isSubmitting}
      >
        {isSubmitting ? '...' : 'Run'}
      </button>
    </form>
  );
}
