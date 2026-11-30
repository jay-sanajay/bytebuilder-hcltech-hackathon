import React from 'react';
import Spinner from './Spinner.jsx';

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled = false,
  fullWidth = false,
  type = 'button',
  onClick,
  className = '',
  style = {},
  ...props
}) {
  const baseStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    fontFamily: 'inherit',
    fontWeight: 600,
    borderRadius: 'var(--radius-md)',
    cursor: disabled || isLoading ? 'not-allowed' : 'pointer',
    transition: 'background-color var(--transition-fast), border-color var(--transition-fast), opacity var(--transition-fast)',
    textDecoration: 'none',
    width: fullWidth ? '100%' : 'auto',
    opacity: disabled ? 0.6 : 1,
    border: '1px solid transparent',
    ...style
  };

  const sizeStyles = {
    sm: { padding: '6px 12px', fontSize: 'var(--font-size-sm)', minHeight: '36px' },
    md: { padding: '10px 18px', fontSize: 'var(--font-size-base)', minHeight: '44px' },
    lg: { padding: '14px 24px', fontSize: 'var(--font-size-lg)', minHeight: '50px' }
  }[size] || sizeStyles.md;

  const variantStyles = {
    primary: {
      backgroundColor: 'var(--color-primary)',
      color: '#ffffff',
      borderColor: 'var(--color-primary)'
    },
    secondary: {
      backgroundColor: 'var(--color-primary-light)',
      color: 'var(--color-primary)',
      borderColor: 'var(--color-primary-tint)'
    },
    outline: {
      backgroundColor: 'transparent',
      color: 'var(--color-text-main)',
      borderColor: 'var(--color-border-strong)'
    },
    ghost: {
      backgroundColor: 'transparent',
      color: 'var(--color-text-muted)',
      borderColor: 'transparent'
    },
    danger: {
      backgroundColor: 'var(--color-danger)',
      color: '#ffffff',
      borderColor: 'var(--color-danger)'
    }
  }[variant] || variantStyles.primary;

  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      onClick={onClick}
      style={{ ...baseStyle, ...sizeStyles, ...variantStyles }}
      className={className}
      {...props}
    >
      {isLoading && <Spinner size="sm" color="currentColor" />}
      {children}
    </button>
  );
}
