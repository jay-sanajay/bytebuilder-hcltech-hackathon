import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import AppLayout from '../../components/layout/AppLayout.jsx';
import Stepper from '../../components/ui/Stepper.jsx';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui/Card.jsx';
import Checkbox from '../../components/ui/Checkbox.jsx';
import Button from '../../components/ui/Button.jsx';
import Alert from '../../components/ui/Alert.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import SimulatedTag from '../../components/ui/SimulatedTag.jsx';
import { api, ApiError } from '../../api/client.js';

export default function Consent() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [applicationData, setApplicationData] = useState(null);
  const [healthPlan, setHealthPlan] = useState(null);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [isPageLoading, setIsPageLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch application details on mount
  useEffect(() => {
    let isMounted = true;

    async function loadApplication() {
      try {
        setIsPageLoading(true);
        const data = await api.getApplication(id);
        if (isMounted) {
          setApplicationData(data);

          // If consent already given, user can advance directly to upload
          if (data?.application?.status !== 'DRAFT') {
            setAccepted(true);
          }
        }
      } catch (err) {
        if (isMounted) {
          setApiError(err.message || 'Unable to retrieve application details.');
        }
      } finally {
        if (isMounted) {
          setIsPageLoading(false);
        }
      }
    }

    if (id) {
      loadApplication();
      try {
        const stored = sessionStorage.getItem(`swasthya_plan_${id}`);
        if (stored) setHealthPlan(JSON.parse(stored));
      } catch {
        // Ignore storage read error
      }
    }

    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setApiError(null);

    if (!accepted) {
      setError('You must accept the consent terms to continue with your KYC onboarding.');
      return;
    }

    setIsSubmitting(true);
    try {
      // Contract: giveConsent(id, 'v1') -> POST /applications/:id/consent { consentVersion: "v1", accepted: true }
      await api.giveConsent(id, 'v1');
      navigate(`/apply/${id}/upload`);
    } catch (err) {
      if (err instanceof ApiError) {
        // If already consented (e.g. 409 transition), allow continuing to upload
        if (err.code === 'INVALID_STATE_TRANSITION' || applicationData?.application?.status !== 'DRAFT') {
          navigate(`/apply/${id}/upload`);
          return;
        }
        setApiError(err.message || 'Could not record consent.');
      } else {
        setApiError(err.message || 'An unexpected error occurred. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const customer = applicationData?.customer;
  const application = applicationData?.application;

  return (
    <AppLayout>
      <Stepper currentStep={2} />

      {isPageLoading ? (
        <div style={{ textAlign: 'center', padding: 'var(--space-12) 0' }}>
          <Spinner size="lg" color="var(--color-primary)" />
          <p style={{ marginTop: 'var(--space-4)', color: 'var(--color-text-muted)' }}>
            Retrieving application details...
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          {apiError && (
            <Alert tone="danger" title="Consent Processing Error" style={{ marginBottom: 'var(--space-6)' }}>
              {apiError}
            </Alert>
          )}

          {/* Applicant & Policy Summary Card */}
          <Card style={{ marginBottom: 'var(--space-6)' }}>
            <CardHeader style={{ paddingBottom: 'var(--space-3)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <CardTitle style={{ fontSize: 'var(--font-size-lg)' }}>Application Summary</CardTitle>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <StatusBadge status={application?.status || 'DRAFT'} />
                  <SimulatedTag text={`ID: ${id?.slice(0, 8)}...`} />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: 'var(--space-4)',
                  fontSize: 'var(--font-size-sm)'
                }}
              >
                <div>
                  <span style={{ color: 'var(--color-text-muted)', display: 'block', fontSize: 'var(--font-size-xs)' }}>
                    Applicant Name
                  </span>
                  <strong style={{ color: 'var(--color-text-main)' }}>{customer?.fullName || '—'}</strong>
                </div>

                <div>
                  <span style={{ color: 'var(--color-text-muted)', display: 'block', fontSize: 'var(--font-size-xs)' }}>
                    Date of Birth
                  </span>
                  <strong style={{ color: 'var(--color-text-main)' }}>{customer?.dateOfBirth || '—'}</strong>
                </div>

                <div>
                  <span style={{ color: 'var(--color-text-muted)', display: 'block', fontSize: 'var(--font-size-xs)' }}>
                    Mobile Number
                  </span>
                  <span style={{ fontFamily: 'monospace', color: 'var(--color-text-main)' }}>
                    {customer?.mobile || '—'}
                  </span>
                </div>

                <div>
                  <span style={{ color: 'var(--color-text-muted)', display: 'block', fontSize: 'var(--font-size-xs)' }}>
                    Selected Cover
                  </span>
                  <span style={{ color: 'var(--color-primary-dark)', fontWeight: 600 }}>
                    {healthPlan?.planType || 'Health Shield'} (₹{healthPlan?.sumInsured ? (parseInt(healthPlan.sumInsured) / 100000) + ' Lakh' : '10 Lakh'})
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Versioned Consent Card */}
          <Card>
            <CardHeader>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CardTitle>Digital KYC Consent & Regulatory Declaration</CardTitle>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    padding: '2px 6px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--color-primary-light)',
                    color: 'var(--color-primary-dark)'
                  }}
                >
                  Version v1
                </span>
              </div>
              <CardDescription>
                Step 2 of 4: Please review and accept the terms governing automated identity document verification.
              </CardDescription>
            </CardHeader>

            <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {/* Terms Box */}
              <div
                style={{
                  maxHeight: '220px',
                  overflowY: 'auto',
                  padding: 'var(--space-4)',
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-border)',
                  fontSize: 'var(--font-size-xs)',
                  lineHeight: 1.6,
                  color: 'var(--color-text-main)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}
              >
                <p>
                  <strong>1. Purpose of Data Collection:</strong> I hereby declare that the personal information and identity details provided for this health insurance onboarding are true and accurate. I authorize SwasthyaSetu Health (Demo) to verify my details as required under applicable health insurance onboarding guidelines.
                </p>
                <p>
                  <strong>2. Multimodal AI Document Processing:</strong> I consent to the automated processing of my uploaded identification document photo via multimodal artificial intelligence (Gemini). I acknowledge that AI extraction is assistive and that all verification outcomes are evaluated deterministically and subject to human review.
                </p>
                <p>
                  <strong>3. Synthetic Data & Non-Production Scope:</strong> I understand that this system is a hackathon prototype operating with synthetic specimen data. No live government verification or legally binding insurance policy issuance occurs through this demonstrator.
                </p>
                <p>
                  <strong>4. Human Oversight:</strong> Any discrepancy, legibility issue, or extraction uncertainty will be routed to a designated KYC verification officer for review before final onboarding decision.
                </p>
              </div>

              {/* Consent Checkbox */}
              <div
                style={{
                  padding: 'var(--space-4)',
                  backgroundColor: accepted ? 'var(--color-primary-light)' : 'transparent',
                  borderRadius: 'var(--radius-md)',
                  border: `1px solid ${accepted ? 'var(--color-primary-tint)' : 'var(--color-border)'}`,
                  transition: 'background-color var(--transition-fast)'
                }}
              >
                <Checkbox
                  id="consentAccepted"
                  name="consentAccepted"
                  checked={accepted}
                  onChange={(e) => {
                    setAccepted(e.target.checked);
                    if (e.target.checked) setError(null);
                  }}
                  error={error}
                  required
                >
                  <strong>I accept the digital KYC terms (v1)</strong> and give my consent for SwasthyaSetu to process my synthetic identity document for health insurance onboarding.
                </Checkbox>
              </div>
            </CardContent>

            <CardFooter>
              <Link to="/apply" style={{ textDecoration: 'none' }}>
                <Button variant="ghost" size="md">
                  &larr; Back to Details
                </Button>
              </Link>
              <Button type="submit" variant="primary" size="md" isLoading={isSubmitting}>
                Accept & Proceed to Upload &rarr;
              </Button>
            </CardFooter>
          </Card>
        </form>
      )}
    </AppLayout>
  );
}
