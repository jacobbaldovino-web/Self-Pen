import React, { useState } from 'react';
import { Sparkles, X, Loader2 } from 'lucide-react';
import { apiFetch } from '../utils/api.js';

export default function AiHintPopover({ context, codeByLang, onClose }) {
  const [question, setQuestion] = useState(
    context?.error ? `Why did I get this error?` : ''
  );
  const [loading, setLoading] = useState(false);
  const [hint, setHint] = useState('');
  const [error, setError] = useState('');

  const language = context?.language || 'js';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setHint('');
    try {
      const data = await apiFetch('/api/ai/hint', {
        method: 'POST',
        body: {
          language,
          error: context?.error || '',
          question: question.trim() || 'Is there a syntax issue in this snippet?',
          code: codeByLang[language] || '',
        },
      });
      setHint(data.hint);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ai-popover" role="dialog" aria-label="AI syntax helper">
      <div className="ai-popover-header">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Sparkles size={14} />
          Syntax Hint ({language.toUpperCase()})
        </span>
        <button
          type="button"
          className="btn btn-sm btn-icon"
          style={{ height: 24, width: 24, background: 'transparent', border: 'none' }}
          onClick={onClose}
          aria-label="Close hint panel"
        >
          <X size={14} />
        </button>
      </div>

      <form className="ai-popover-body" onSubmit={handleSubmit}>
        {context?.error && (
          <div className="alert alert-error" style={{ fontSize: 12, padding: '8px 10px' }}>
            {context.error}
          </div>
        )}

        <div className="field">
          <label htmlFor="ai-question-input">Quick syntax question</label>
          <input
            id="ai-question-input"
            className="input"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g., Missing bracket? Why won't this center?"
          />
        </div>

        <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
          {loading ? <Loader2 size={13} className="spin" /> : <Sparkles size={13} />}
          {loading ? 'Thinking...' : 'Get Hint'}
        </button>

        {error && <div className="alert alert-error" style={{ fontSize: 12 }}>{error}</div>}
        {hint && <div className="ai-response">{hint}</div>}
      </form>
    </div>
  );
}
