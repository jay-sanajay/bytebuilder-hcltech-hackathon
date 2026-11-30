import React from 'react';
import { statusCopy } from '@swasthya/shared';

export default function StatusBadge({ status, className = '' }) {
  const meta = statusCopy[status] || { label: status || 'UNKNOWN', tone: 'info' };

  const toneStyles = {
    info: { bg: 'var(--color-info-bg)', text: 'var(--color-info)', border: 'var(--color-info-border)' },
    warning: { bg: 'var(--color-warning-bg)', text: 'var(--color-warning)', border: 'var(--color-warning-border)' },
    danger: { bg: 'var(--color-danger-bg)', text: 'var(--color-danger)', border: 'var(--color-danger-border)' },
    success: { bg: 'var(--color-success-bg)', text: 'var(--color-success)', border: 'var(--color-success-border)' }
  }[meta.tone] || { bg: 'var(--color-surface-subtle)', text: 'var(--color-text-main)', border: 'var(--color-border)' };

  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '3px 10px',
        borderRadius: 'var(--radius-full)',
        fontSize: 'var(--font-size-xs)',
        fontWeight: 600,
        backgroundColor: toneStyles.bg,
        color: toneStyles.text,
        border: `1px solid ${toneStyles.border}`,
        letterSpacing: '0.02em',
        whiteSpace: 'nowrap'
      }}
    >
      <span
        style={{
          width: '6px',
          height: '6px',
          borderRadius: '50%',
          backgroundColor: toneStyles.text
        }}
        aria-hidden="true"
      />
      {meta.label}
    </span>
  );
}
