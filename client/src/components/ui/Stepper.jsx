import React from 'react';

const STEPS = [
  { step: 1, title: 'Details', description: 'Personal & Policy' },
  { step: 2, title: 'Consent', description: 'Regulatory Terms' },
  { step: 3, title: 'Documents', description: 'ID & Health Proof' },
  { step: 4, title: 'Status', description: 'Verification' }
];

export default function Stepper({ currentStep = 1 }) {
  return (
    <nav aria-label="Onboarding Progress" style={{ margin: 'var(--space-6) 0 var(--space-8)' }}>
      <ol
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          listStyle: 'none',
          padding: 0,
          margin: 0,
          position: 'relative'
        }}
      >
        {STEPS.map((item, index) => {
          const isDone = item.step < currentStep;
          const isCurrent = item.step === currentStep;

          return (
            <li
              key={item.step}
              aria-current={isCurrent ? 'step' : undefined}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                position: 'relative',
                textAlign: 'center'
              }}
            >
              {/* Connector line between steps */}
              {index > 0 && (
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    top: '16px',
                    left: '-50%',
                    right: '50%',
                    height: '2px',
                    backgroundColor: isDone || isCurrent ? 'var(--color-primary)' : 'var(--color-border)',
                    zIndex: 1,
                    transition: 'background-color var(--transition-normal)'
                  }}
                />
              )}

              {/* Step indicator circle */}
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 'var(--font-size-sm)',
                  fontWeight: 600,
                  backgroundColor: isDone
                    ? 'var(--color-primary)'
                    : isCurrent
                    ? 'var(--color-primary)'
                    : 'var(--color-surface)',
                  color: isDone || isCurrent ? '#ffffff' : 'var(--color-text-muted)',
                  border: isDone || isCurrent
                    ? '2px solid var(--color-primary)'
                    : '2px solid var(--color-border)',
                  boxShadow: isCurrent ? '0 0 0 4px var(--color-primary-tint)' : 'none',
                  position: 'relative',
                  zIndex: 2,
                  transition: 'all var(--transition-normal)'
                }}
              >
                {isDone ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                ) : (
                  item.step
                )}
              </div>

              {/* Step Title & Subtitle */}
              <div style={{ marginTop: '8px' }}>
                <span
                  style={{
                    display: 'block',
                    fontSize: 'var(--font-size-xs)',
                    fontWeight: isCurrent ? 700 : 500,
                    color: isCurrent ? 'var(--color-primary-dark)' : isDone ? 'var(--color-text-main)' : 'var(--color-text-muted)'
                  }}
                >
                  {item.title}
                </span>
                <span
                  style={{
                    display: 'block',
                    fontSize: '11px',
                    color: 'var(--color-text-subtle)'
                  }}
                >
                  {item.description}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
