import React from 'react';

export default function Checkbox({
  id,
  name,
  checked,
  onChange,
  label,
  children,
  error,
  required = false,
  disabled = false,
  className = '',
  style = {}
}) {
  const inputId = id || name;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', ...style }} className={className}>
      <label
        htmlFor={inputId}
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '12px',
          cursor: disabled ? 'not-allowed' : 'pointer',
          userSelect: 'none'
        }}
      >
        <input
          id={inputId}
          name={name}
          type="checkbox"
          checked={checked}
          onChange={onChange}
          disabled={disabled}
          required={required}
          aria-invalid={!!error}
          style={{
            width: '18px',
            height: '18px',
            marginTop: '3px',
            accentColor: 'var(--color-primary)',
            cursor: 'inherit',
            flexShrink: 0
          }}
        />
        <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-main)', lineHeight: '1.4' }}>
          {label || children}
        </div>
      </label>

      {error && (
        <span
          role="alert"
          style={{
            fontSize: 'var(--font-size-xs)',
            color: 'var(--color-danger)',
            marginLeft: '30px',
            fontWeight: 500
          }}
        >
          {error}
        </span>
      )}
    </div>
  );
}
