import React from 'react';
import SimulatedTag from '../ui/SimulatedTag.jsx';

export default function Footer() {
  return (
    <footer
      style={{
        backgroundColor: 'var(--color-surface)',
        borderTop: '1px solid var(--color-border)',
        marginTop: 'auto',
        padding: 'var(--space-8) 0 var(--space-6)',
        fontSize: 'var(--font-size-xs)',
        color: 'var(--color-text-muted)'
      }}
    >
      <div className="app-container" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <strong style={{ color: 'var(--color-text-main)' }}>SwasthyaSetu Health (Demo)</strong>
            <span>&bull;</span>
            <span>AI-Assisted Digital KYC Prototype</span>
            <SimulatedTag />
          </div>
          <div>HCLTech Hackathon &bull; ByteBuilder Team</div>
        </div>

        <div
          style={{
            padding: 'var(--space-3) var(--space-4)',
            backgroundColor: 'var(--color-surface-subtle)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--color-border)',
            lineHeight: 1.6
          }}
        >
          <strong>IRDAI / UIDAI Regulatory Notice:</strong> This demonstrator operates on synthetic specimen data only. It does not perform live UIDAI Aadhaar, PAN NSDL, CKYC registry lookups, or insurance underwriting. In accordance with IRDAI AML/CFT guidelines, official KYC requires authorized government channels and licensed insurer verification.
        </div>
      </div>
    </footer>
  );
}
