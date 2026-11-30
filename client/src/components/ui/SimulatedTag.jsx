import React from 'react';

export default function SimulatedTag({ text = 'SIMULATED', title = 'This check or service is a simulated prototype mock' }) {
  return (
    <span
      title={title}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 8px',
        fontSize: 'var(--font-size-xs)',
        fontWeight: 600,
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
        borderRadius: 'var(--radius-sm)',
        backgroundColor: 'var(--color-surface-subtle)',
        color: 'var(--color-text-muted)',
        border: '1px solid var(--color-border)'
      }}
    >
      {text}
    </span>
  );
}
