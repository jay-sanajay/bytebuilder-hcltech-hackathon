import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import SimulatedTag from '../ui/SimulatedTag.jsx';

export default function Navbar() {
  const location = useLocation();

  return (
    <header
      style={{
        backgroundColor: 'var(--color-surface)',
        borderBottom: '1px solid var(--color-border)',
        boxShadow: 'var(--shadow-sm)',
        position: 'sticky',
        top: 0,
        zIndex: 50
      }}
    >
      <div
        className="app-container"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          rowGap: '8px',
          minHeight: '64px',
          paddingTop: '8px',
          paddingBottom: '8px'
        }}
      >
        {/* Brand Logo & Name */}
        <Link
          to="/"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            textDecoration: 'none'
          }}
        >
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-primary)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: '18px',
              boxShadow: '0 2px 4px rgba(15, 118, 110, 0.25)'
            }}
          >
            +
          </div>
          <div>
            <div
              style={{
                fontSize: 'var(--font-size-lg)',
                fontWeight: 700,
                color: 'var(--color-text-main)',
                lineHeight: 1.1
              }}
            >
              Swasthya<span style={{ color: 'var(--color-primary)' }}>Setu</span>
            </div>
            <div
              style={{
                fontSize: '11px',
                color: 'var(--color-text-muted)',
                letterSpacing: '0.02em'
              }}
            >
              Health Insurance KYC
            </div>
          </div>
          <SimulatedTag text="DEMO" />
        </Link>

        {/* Navigation Actions */}
        <nav style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px 16px' }}>
          <Link
            to="/"
            style={{
              fontSize: 'var(--font-size-sm)',
              fontWeight: 500,
              color: location.pathname === '/' ? 'var(--color-primary)' : 'var(--color-text-muted)'
            }}
          >
            Overview
          </Link>
          <Link
            to="/apply"
            style={{
              fontSize: 'var(--font-size-sm)',
              fontWeight: 600,
              padding: '6px 14px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-primary)',
              color: '#ffffff',
              textDecoration: 'none',
              transition: 'background-color var(--transition-fast)'
            }}
          >
            New Application
          </Link>
          <Link
            to="/review"
            style={{
              fontSize: 'var(--font-size-xs)',
              fontWeight: 500,
              color: 'var(--color-text-muted)',
              padding: '4px 8px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--color-border)'
            }}
            title="Reviewer portal for insurance officers"
          >
            Reviewer View &rarr;
          </Link>
        </nav>
      </div>
    </header>
  );
}
