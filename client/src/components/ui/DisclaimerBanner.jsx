import React from 'react';

export default function DisclaimerBanner() {
  return (
    <aside
      aria-label="Prototype Disclaimer"
      style={{
        backgroundColor: '#FFFBEB',
        borderBottom: '1px solid #FDE68A',
        color: '#92400E',
        fontSize: 'var(--font-size-xs)',
        padding: '6px 16px',
        textAlign: 'center',
        fontWeight: 500
      }}
    >
      <strong>SWASTHYASETU HEALTH (DEMO)</strong> &bull; Hackathon prototype using synthetic data only. Not a live government (UIDAI/PAN/CKYC) or insurance underwriting service.
    </aside>
  );
}
