import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { statusCopy, reasonCopy } from '@swasthya/shared';
import AppLayout from '../../components/layout/AppLayout.jsx';
import Stepper from '../../components/ui/Stepper.jsx';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Alert from '../../components/ui/Alert.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import SimulatedTag from '../../components/ui/SimulatedTag.jsx';
import AiTag from '../../components/ui/AiTag.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { api, ApiError } from '../../api/client.js';

export default function Status() {
  const { id } = useParams();

  const [data, setData] = useState(null);
  const [healthPlan, setHealthPlan] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchStatus = useCallback(async (showRefreshing = false) => {
    if (!id) return;
    if (showRefreshing) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);

    try {
      const res = await api.getApplication(id);
      setData(res);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message || 'Unable to retrieve KYC application status.');
      } else {
        setError('Network error: unable to load status. Please try refreshing.');
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    fetchStatus();

    try {
      const stored = sessionStorage.getItem(`swasthya_plan_${id}`);
      if (stored) setHealthPlan(JSON.parse(stored));
    } catch {
      // Ignore storage error
    }
  }, [fetchStatus, id]);

  const application = data?.application;
  const customer = data?.customer;
  const latestDoc = data?.latestDocument;
  const events = data?.events || [];
  const status = application?.status || 'PROCESSING';
  const meta = statusCopy[status] || {
    label: status,
    tone: 'info',
    message: 'Your application is being processed.',
    nextStep: 'Check back shortly for status updates.'
  };

  const reasonCodes = application?.reasonCodes || [];
  const checks = latestDoc?.checks || latestDoc?.validation?.checks || [];
  const latestReviewerNote = [...events].reverse().find((ev) => ev.actorRole === 'REVIEWER' && ev.note)?.note;

  return (
    <AppLayout>
      <Stepper currentStep={4} />

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: 'var(--space-12) 0' }}>
          <Spinner size="lg" color="var(--color-primary)" />
          <p style={{ marginTop: 'var(--space-4)', color: 'var(--color-text-muted)' }}>
            Retrieving verification status...
          </p>
        </div>
      ) : error ? (
        <Alert tone="danger" title="Error Loading Status">
          {error}
          <div style={{ marginTop: '12px' }}>
            <Button size="sm" variant="outline" onClick={() => fetchStatus()}>
              Try Again
            </Button>
          </div>
        </Alert>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {/* Main Status Hero Card */}
          <Card
            style={{
              borderLeft: `6px solid ${
                meta.tone === 'success'
                  ? 'var(--color-success)'
                  : meta.tone === 'warning'
                  ? 'var(--color-warning)'
                  : meta.tone === 'danger'
                  ? 'var(--color-danger)'
                  : 'var(--color-info)'
              }`
            }}
          >
            <CardHeader>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                    <StatusBadge status={status} />
                    <SimulatedTag text={`Application: ${id?.slice(0, 8)}...`} />
                  </div>
                  <CardTitle style={{ fontSize: 'var(--font-size-2xl)' }}>
                    {meta.message}
                  </CardTitle>
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => fetchStatus(true)}
                  isLoading={isRefreshing}
                >
                  ↻ Refresh Status
                </Button>
              </div>
            </CardHeader>

            <CardContent>
              <div
                style={{
                  padding: 'var(--space-4)',
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-border)'
                }}
              >
                <strong style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-main)' }}>
                  Next Step:
                </strong>
                <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', margin: '4px 0 0' }}>
                  {meta.nextStep}
                </p>
              </div>

              {/* Action Required Callout */}
              {status === 'ACTION_REQUIRED' && (
                <div
                  style={{
                    marginTop: 'var(--space-4)',
                    padding: 'var(--space-4)',
                    backgroundColor: 'var(--color-warning-bg)',
                    border: '1px solid var(--color-warning-border)',
                    borderRadius: 'var(--radius-md)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '12px'
                  }}
                >
                  <div>
                    <strong style={{ color: 'var(--color-warning)', fontSize: 'var(--font-size-sm)' }}>
                      Re-upload Required:
                    </strong>
                    <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-main)', marginTop: '2px' }}>
                      {reasonCodes.map((code) => reasonCopy[code] || code).join(' ')}
                    </div>
                    {events[events.length - 1]?.actorRole === 'REVIEWER' && latestReviewerNote && (
                      <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-main)', marginTop: '6px' }}>
                        Reviewer note: &ldquo;{latestReviewerNote}&rdquo;
                      </div>
                    )}
                  </div>

                  <Link to={`/apply/${id}/upload`} style={{ textDecoration: 'none' }}>
                    <Button size="sm" variant="primary">
                      Re-upload Document &rarr;
                    </Button>
                  </Link>
                </div>
              )}

              {/* Reason Summary for Under Review / Not Proceeding */}
              {(status === 'UNDER_REVIEW' || status === 'NOT_PROCEEDING') && (reasonCodes.length > 0 || latestReviewerNote) && (
                <div
                  style={{
                    marginTop: 'var(--space-4)',
                    padding: 'var(--space-4)',
                    backgroundColor: status === 'NOT_PROCEEDING' ? 'var(--color-danger-bg)' : 'var(--color-info-bg)',
                    border: `1px solid ${status === 'NOT_PROCEEDING' ? 'var(--color-danger-border)' : 'var(--color-info-border)'}`,
                    borderRadius: 'var(--radius-md)'
                  }}
                >
                  <strong
                    style={{
                      color: status === 'NOT_PROCEEDING' ? 'var(--color-danger)' : 'var(--color-info)',
                      fontSize: 'var(--font-size-sm)'
                    }}
                  >
                    {status === 'NOT_PROCEEDING' ? 'Recorded Review Reason:' : 'Why this case is with a reviewer:'}
                  </strong>
                  {reasonCodes.length > 0 && (
                    <ul style={{ margin: '6px 0 0 18px', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-main)' }}>
                      {reasonCodes.map((code) => (
                        <li key={code}>{reasonCopy[code] || code}</li>
                      ))}
                    </ul>
                  )}
                  {status === 'NOT_PROCEEDING' && latestReviewerNote && (
                    <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-main)', marginTop: '6px' }}>
                      Reviewer note: &ldquo;{latestReviewerNote}&rdquo;
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Applicant & Policy Overview */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: 'var(--space-6)'
            }}
          >
            {/* Applicant Details */}
            <Card>
              <CardHeader>
                <CardTitle style={{ fontSize: 'var(--font-size-base)' }}>Applicant Information</CardTitle>
                <CardDescription>Personal details recorded for this application</CardDescription>
              </CardHeader>
              <CardContent>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: 'var(--font-size-sm)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--color-text-muted)' }}>Name</span>
                    <strong>{customer?.fullName || '—'}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--color-text-muted)' }}>Date of Birth</span>
                    <strong>{customer?.dateOfBirth || '—'}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--color-text-muted)' }}>Mobile</span>
                    <span style={{ fontFamily: 'monospace' }}>{customer?.mobile || '—'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--color-text-muted)' }}>Email</span>
                    <span style={{ fontFamily: 'monospace' }}>{customer?.email || '—'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--color-text-muted)' }}>Upload Attempts</span>
                    <span>{application?.uploadAttempts || 0} / 3</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Health Cover Summary */}
            <Card>
              <CardHeader>
                <CardTitle style={{ fontSize: 'var(--font-size-base)' }}>Health Insurance Policy</CardTitle>
                <CardDescription>Selected insurance protection plan</CardDescription>
              </CardHeader>
              <CardContent>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: 'var(--font-size-sm)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--color-text-muted)' }}>Plan Type</span>
                    <strong style={{ color: 'var(--color-primary-dark)' }}>
                      {healthPlan?.planType || 'Comprehensive Health Shield'}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--color-text-muted)' }}>Sum Insured</span>
                    <strong>
                      ₹{healthPlan?.sumInsured ? (parseInt(healthPlan.sumInsured) / 100000) + ' Lakh' : '10 Lakh'}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--color-text-muted)' }}>Consent Version</span>
                    <span>{application?.consentVersion || 'v1'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--color-text-muted)' }}>Consent Recorded</span>
                    <span style={{ fontSize: 'var(--font-size-xs)' }}>
                      {application?.consentAt ? new Date(application.consentAt).toLocaleString() : 'Yes'}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Validation Checks Table (if document processed) */}
          {(checks.length > 0 || latestDoc) && (
            <Card>
              <CardHeader>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <CardTitle style={{ fontSize: 'var(--font-size-base)' }}>Document Checks (Prototype)</CardTitle>
                    <CardDescription>
                      Deterministic JavaScript rules evaluated against extracted fields
                      {latestDoc?.legibility ? ` • Legibility: ${latestDoc.legibility}` : ''}
                    </CardDescription>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    {latestDoc?.aiMode === 'mock' ? (
                      <SimulatedTag text="SIMULATED AI" />
                    ) : (
                      <AiTag text="AI-extracted, may contain errors" />
                    )}
                    {latestDoc?.registry && (
                      <SimulatedTag text={`SIMULATED REGISTRY: ${latestDoc.registry.result || 'N/A'}`} />
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent style={{ padding: 0 }}>
                {checks.length === 0 ? (
                  <div style={{ padding: 'var(--space-4) var(--space-6)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
                    No automated rule checks were recorded for this upload.
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-sm)' }}>
                      <thead>
                        <tr style={{ backgroundColor: 'var(--color-surface-subtle)', textAlign: 'left', borderBottom: '1px solid var(--color-border)' }}>
                          <th scope="col" style={{ padding: '10px 16px', fontWeight: 600 }}>Rule</th>
                          <th scope="col" style={{ padding: '10px 16px', fontWeight: 600 }}>Outcome</th>
                          <th scope="col" style={{ padding: '10px 16px', fontWeight: 600 }}>Message</th>
                        </tr>
                      </thead>
                      <tbody>
                        {checks.map((check, idx) => (
                          <tr key={idx} style={{ borderBottom: '1px solid var(--color-border)' }}>
                            <td style={{ padding: '12px 16px', fontWeight: 500 }}>{check.label || check.ruleId}</td>
                            <td style={{ padding: '12px 16px' }}>
                              <span
                                style={{
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  padding: '2px 8px',
                                  borderRadius: 'var(--radius-sm)',
                                  backgroundColor:
                                    check.result === 'PASS'
                                      ? 'var(--color-success-bg)'
                                      : check.result === 'WARN'
                                      ? 'var(--color-warning-bg)'
                                      : 'var(--color-danger-bg)',
                                  color:
                                    check.result === 'PASS'
                                      ? 'var(--color-success)'
                                      : check.result === 'WARN'
                                      ? 'var(--color-warning)'
                                      : 'var(--color-danger)'
                                }}
                              >
                                {check.result}
                              </span>
                            </td>
                            <td style={{ padding: '12px 16px', color: 'var(--color-text-muted)' }}>
                              {check.message}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Audit / Review Events Timeline */}
          {events.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle style={{ fontSize: 'var(--font-size-base)' }}>Audit History & Review Events</CardTitle>
                <CardDescription>Traceable record of all state transitions and reviewer actions</CardDescription>
              </CardHeader>
              <CardContent>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {events.map((ev, index) => (
                    <div
                      key={index}
                      style={{
                        padding: '10px 14px',
                        backgroundColor: 'var(--color-surface-subtle)',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--color-border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '8px',
                        fontSize: 'var(--font-size-xs)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            fontWeight: 700,
                            color: 'var(--color-primary-dark)',
                            backgroundColor: 'var(--color-primary-light)',
                            padding: '2px 6px',
                            borderRadius: 'var(--radius-sm)'
                          }}
                        >
                          {ev.action}
                        </span>
                        <span style={{ color: 'var(--color-text-main)' }}>
                          {ev.fromStatus ? `${ev.fromStatus} → ${ev.toStatus}` : ev.toStatus}
                        </span>
                        {ev.note && (
                          <span style={{ color: 'var(--color-text-muted)', fontStyle: 'italic' }}>
                            &ldquo;{ev.note}&rdquo;
                          </span>
                        )}
                      </div>
                      <span style={{ color: 'var(--color-text-subtle)' }}>
                        {new Date(ev.createdAt).toLocaleTimeString()} &bull; {ev.actorRole}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <div style={{ textAlign: 'center', marginTop: 'var(--space-4)' }}>
            <Link to="/" style={{ textDecoration: 'none' }}>
              <Button variant="ghost" size="sm">
                &larr; Back to Home
              </Button>
            </Link>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
