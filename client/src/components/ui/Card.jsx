import React from 'react';

export function Card({ children, className = '', style = {}, ...props }) {
  return (
    <div
      style={{
        backgroundColor: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-lg)',
        boxShadow: 'var(--shadow-sm)',
        overflow: 'hidden',
        ...style
      }}
      className={className}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className = '', style = {} }) {
  return (
    <div
      style={{
        padding: 'var(--space-6) var(--space-6) var(--space-3)',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        ...style
      }}
      className={className}
    >
      {children}
    </div>
  );
}

export function CardTitle({ children, className = '', style = {} }) {
  return (
    <h3
      style={{
        fontSize: 'var(--font-size-xl)',
        fontWeight: 600,
        color: 'var(--color-text-main)',
        margin: 0,
        ...style
      }}
      className={className}
    >
      {children}
    </h3>
  );
}

export function CardDescription({ children, className = '', style = {} }) {
  return (
    <p
      style={{
        fontSize: 'var(--font-size-sm)',
        color: 'var(--color-text-muted)',
        margin: 0,
        ...style
      }}
      className={className}
    >
      {children}
    </p>
  );
}

export function CardContent({ children, className = '', style = {} }) {
  return (
    <div
      style={{
        padding: 'var(--space-4) var(--space-6) var(--space-6)',
        ...style
      }}
      className={className}
    >
      {children}
    </div>
  );
}

export function CardFooter({ children, className = '', style = {} }) {
  return (
    <div
      style={{
        padding: 'var(--space-4) var(--space-6)',
        backgroundColor: 'var(--color-surface-subtle)',
        borderTop: '1px solid var(--color-border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        ...style
      }}
      className={className}
    >
      {children}
    </div>
  );
}

export default Card;
