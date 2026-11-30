import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AppLayout from '../../components/layout/AppLayout.jsx';
import Button from '../../components/ui/Button.jsx';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import SimulatedTag from '../../components/ui/SimulatedTag.jsx';
import AiTag from '../../components/ui/AiTag.jsx';

export default function Landing() {
  const navigate = useNavigate();

  const handleDemoSelect = (persona) => {
    navigate(`/apply?demo=${persona}`);
  };

  return (
    <AppLayout>
      {/* Hero Section */}
      <section style={{ textAlign: 'center', padding: 'var(--space-8) 0 var(--space-12)' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginBottom: 'var(--space-4)' }}>
          <SimulatedTag text="DEMO PROTOTYPE" />
          <AiTag text="Gemini AI Multimodal" />
        </div>

        <h1
          style={{
            fontSize: 'clamp(2rem, 4vw, 2.75rem)',
            fontWeight: 800,
            color: 'var(--color-text-main)',
            lineHeight: 1.2,
            marginBottom: 'var(--space-4)',
            letterSpacing: '-0.03em'
          }}
        >
          AI-Assisted Digital KYC for{' '}
          <span style={{ color: 'var(--color-primary)' }}>Health Insurance</span>
        </h1>

        <p
          style={{
            fontSize: 'var(--font-size-lg)',
            color: 'var(--color-text-muted)',
            maxWidth: '680px',
            margin: '0 auto var(--space-8)',
            lineHeight: 1.6
          }}
        >
          Fast, transparent, and secure digital onboarding. Submit your health insurance application, upload synthetic identification proofs, and track automated verification in real time.
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <Link to="/apply" style={{ textDecoration: 'none' }}>
            <Button size="lg" variant="primary">
              Start KYC Onboarding &rarr;
            </Button>
          </Link>
          <a href="#how-it-works" style={{ textDecoration: 'none' }}>
            <Button size="lg" variant="outline">
              Learn the Process
            </Button>
          </a>
        </div>
      </section>

      {/* 3 Value Pillars */}
      <section style={{ marginBottom: 'var(--space-12)' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 'var(--space-6)'
          }}
        >
          <Card>
            <CardContent style={{ padding: 'var(--space-6)' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-primary-light)',
                  color: 'var(--color-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 'var(--space-4)',
                  fontSize: '20px'
                }}
              >
                📋
              </div>
              <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: '8px' }}>
                Seamless Intake
              </h3>
              <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', lineHeight: 1.5 }}>
                Enter your basic details and select your health insurance policy tier with full client-side validation.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent style={{ padding: 'var(--space-6)' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-primary-light)',
                  color: 'var(--color-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 'var(--space-4)',
                  fontSize: '20px'
                }}
              >
                🔍
              </div>
              <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: '8px' }}>
                AI Document Reading
              </h3>
              <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', lineHeight: 1.5 }}>
                Gemini reads synthetic ID documents to structure fields, checking legibility, ID format, and completeness.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent style={{ padding: 'var(--space-6)' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-primary-light)',
                  color: 'var(--color-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 'var(--space-4)',
                  fontSize: '20px'
                }}
              >
                ⚖️
              </div>
              <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 600, marginBottom: '8px' }}>
                Deterministic & Human Review
              </h3>
              <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', lineHeight: 1.5 }}>
                Clear JavaScript rules compare extracted data against declared values. Uncertain cases route directly to insurance officers.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* How it works 4-step */}
      <section id="how-it-works" style={{ marginBottom: 'var(--space-12)' }}>
        <div style={{ textAlign: 'center', marginBottom: 'var(--space-8)' }}>
          <h2 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 700, marginBottom: '8px' }}>
            The 4-Step Onboarding Journey
          </h2>
          <p style={{ fontSize: 'var(--font-size-base)', color: 'var(--color-text-muted)' }}>
            Transparent progression from initial application to verification status
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 'var(--space-4)'
          }}
        >
          {[
            { num: '01', title: 'Register', desc: 'Enter name, date of birth, contact information and health cover details.' },
            { num: '02', title: 'Consent', desc: 'Read and accept the demo consent notice (v1) for processing synthetic KYC data.' },
            { num: '03', title: 'Upload', desc: 'Upload your synthetic ID card photo (PNG/JPG, max 5 MB).' },
            { num: '04', title: 'Status', desc: 'View deterministic validation results or human reviewer notes.' }
          ].map((item) => (
            <div
              key={item.num}
              style={{
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-lg)',
                padding: 'var(--space-5)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}
            >
              <span
                style={{
                  fontSize: 'var(--font-size-xs)',
                  fontWeight: 700,
                  color: 'var(--color-primary)',
                  letterSpacing: '0.05em'
                }}
              >
                STEP {item.num}
              </span>
              <h4 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, margin: 0 }}>
                {item.title}
              </h4>
              <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', lineHeight: 1.5, margin: 0 }}>
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Evaluator Quick Demo Launcher */}
      <section
        style={{
          backgroundColor: 'var(--color-primary-light)',
          border: '1px solid var(--color-primary-tint)',
          borderRadius: 'var(--radius-lg)',
          padding: 'var(--space-8)',
          textAlign: 'center'
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
          <SimulatedTag text="HACKATHON DEMO LAUNCHER" />
        </div>
        <h3 style={{ fontSize: 'var(--font-size-xl)', fontWeight: 700, marginBottom: '8px' }}>
          Test Prototype Scenarios
        </h3>
        <p
          style={{
            fontSize: 'var(--font-size-sm)',
            color: 'var(--color-text-muted)',
            maxWidth: '560px',
            margin: '0 auto var(--space-6)',
            lineHeight: 1.5
          }}
        >
          Select one of the three core test personas defined in the Master Implementation Plan to auto-fill declared applicant data:
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleDemoSelect('priya')}
            style={{ backgroundColor: '#ffffff' }}
          >
            🟢 1. Priya Raghavan (Happy Path)
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => handleDemoSelect('arjun')}
            style={{ backgroundColor: '#ffffff' }}
          >
            🟡 2. Arjun Malhotra (DOB Mismatch)
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => handleDemoSelect('meera')}
            style={{ backgroundColor: '#ffffff' }}
          >
            🟠 3. Meera Joshi (Unreadable Card)
          </Button>
        </div>
      </section>
    </AppLayout>
  );
}
