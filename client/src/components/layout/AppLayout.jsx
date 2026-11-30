import React from 'react';
import '../../styles/index.css';
import DisclaimerBanner from '../ui/DisclaimerBanner.jsx';
import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';

export default function AppLayout({ children, maxWidth = '960px' }) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <DisclaimerBanner />
      <Navbar />
      <main
        style={{
          flex: 1,
          width: '100%',
          maxWidth,
          margin: '0 auto',
          padding: 'var(--space-6) var(--space-4) var(--space-12)'
        }}
      >
        {children}
      </main>
      <Footer />
    </div>
  );
}
