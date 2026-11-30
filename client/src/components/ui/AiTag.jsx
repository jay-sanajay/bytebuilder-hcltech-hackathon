import React from 'react';

export default function AiTag({ text = 'AI-extracted, may contain errors' }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '2px 8px',
        fontSize: 'var(--font-size-xs)',
        fontWeight: 500,
        borderRadius: 'var(--radius-sm)',
        backgroundColor: 'var(--color-primary-light)',
        color: 'var(--color-primary-dark)',
        border: '1px solid var(--color-primary-tint)'
      }}
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3z"/>
      </svg>
      {text}
    </span>
  );
}
