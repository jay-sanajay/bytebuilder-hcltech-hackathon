import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ReviewAction, ApplicationStatus, reasonCopy, statusCopy } from '@swasthya/shared';
import AppLayout from '../../components/layout/AppLayout.jsx';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui/Card.jsx';
import TextField from '../../components/ui/TextField.jsx';
import Button from '../../components/ui/Button.jsx';
import Alert from '../../components/ui/Alert.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import SimulatedTag from '../../components/ui/SimulatedTag.jsx';
import AiTag from '../../components/ui/AiTag.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { api, ApiError } from '../../api/client.js';

const STORAGE_KEY = 'swasthya_reviewer_key';
const STORAGE_NAME = 'swasthya_reviewer_name';

const ACTION_OPTIONS = [
  {
    action: ReviewAction.APPROVE,
    title: 'Approve Document Checks',
    targetStatus: ApplicationStatus.CHECKS_COMPLETE,
    variant: 'primary',
    description: 'Marks prototype checks complete. Does not issue a policy or constitute official KYC verification.'
  },
  {
    action: ReviewAction.REQUEST_INFO,
    title: 'Request Re-upload',
    targetStatus: ApplicationStatus.ACTION_REQUIRED,
    variant: 'secondary',
    description: 'Returns the application to the customer and resets upload attempts so they can submit a clearer card.'
  },
  {
    action: ReviewAction.DECLINE,
    title: 'Do Not Proceed',
    targetStatus: ApplicationStatus.NOT_PROCEEDING,
    variant: 'danger',
    description: 'Human-only decision. Stops the online application and displays the recorded reason on the status page.'
  }
];

function ConfidenceMeter({ value }) {
  const pct = typeof value === 'number' && !Number.isNaN(value) ? Math.round(value * 100) : 0;
  const isLow = value !== null && value !== undefined && value < 0.7;
  const barColor = isLow ? 'var(--color-warning)' : 'var(--color-success)';

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '110px' }}>
      <div
        aria-hidden="true"
        style={{
          flex: 1,
          height: '6px',
          backgroundColor: 'var(--color-surface-subtle)',
          borderRadius: 'var(--radius-full)',
          overflow: 'hidden',
          border: '1px solid var(--color-border)'
        }}
      >
        <div style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: '100%', backgroundColor: barColor }} />
      </div>
      <span
        style={{
          fontSize: 'var(--font-size-xs)',
          fontWeight: 600,
          color: isLow ? 'var(--color-warning)' : 'var(--color-text-muted)',
          minWidth: '36px',
          textAlign: 'right'
        }}
      >
        {pct}%
      </span>
    </div>
  );
}

function OutcomePill({ result }) {
  const styles =
    result === 'PASS'
      ? { bg: 'var(--color-success-bg)', color: 'var(--color-success)', border: 'var(--color-success-border)' }
      : result === 'WARN'
      ? { bg: 'var(--color-warning-bg)', color: 'var(--color-warning)', border: 'var(--color-warning-border)' }
      : { bg: 'var(--color-danger-bg)', color: 'var(--color-danger)', border: 'var(--color-danger-border)' };

  return (
    <span
      style={{
        display: 'inline-block',
        fontSize: 'var(--font-size-xs)',
        fontWeight: 700,
        padding: '2px 8px',
        borderRadius: 'var(--radius-sm)',
        backgroundColor: styles.bg,
        color: styles.color,
        border: `1px solid ${styles.border}`
      }}
    >
      {result}
    </span>
  );
}

export default function ReviewDetail() {
  const { id } = useParams();

  const [reviewerKey, setReviewerKey] = useState(() => sessionStorage.getItem(STORAGE_KEY) || '');
  const [keyInput, setKeyInput] = useState('');
  const [authError, setAuthError] = useState(null);

  const [detail, setDetail] = useState(null);
  const [selectedDocIndex, setSelectedDocIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(null);

  const [reviewerName, setReviewerName] = useState(() => sessionStorage.getItem(STORAGE_NAME) || '');
  const [selectedAction, setSelectedAction] = useState(ReviewAction.REQUEST_INFO);
  const [note, setNote] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitSuccess, setSubmitSuccess] = useState(null);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchDetail = useCallback(async (activeKey) => {
    const token = (activeKey ?? reviewerKey).trim();
    if (!token || !id) return;

    setIsLoading(true);
    setAuthError(null);
    setLoadError(null);

    try {
      const res = await api.reviewDetail(token, id);
      sessionStorage.setItem(STORAGE_KEY, token);
      setReviewerKey(token);
      setDetail(res);
      setSelectedDocIndex(0);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'FORBIDDEN') {
        sessionStorage.removeItem(STORAGE_KEY);
        setReviewerKey('');
        setDetail(null);
        setAuthError(err.message || 'Demo reviewer key rejected.');
      } else {
        setLoadError(err.message || 'Failed to load application details.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [id, reviewerKey]);

  useEffect(() => {
    if (reviewerKey) {
      fetchDetail(reviewerKey);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const activeDoc = detail?.documents?.[selectedDocIndex] || null;

  // Fetch the private document image via X-Reviewer-Key header so <img> renders without static exposure.
  useEffect(() => {
    if (!reviewerKey || !id || !activeDoc?.id) {
      setPreviewUrl(null);
      return;
    }

    let revoked = false;
    let objectUrl = null;
    const controller = new AbortController();

    async function loadPreview() {
      setPreviewLoading(true);
      setPreviewError(null);
      setPreviewUrl(null);

      try {
        const res = await fetch(api.reviewDocumentUrl(id, activeDoc.id), {
          headers: { 'X-Reviewer-Key': reviewerKey },
          signal: controller.signal
        });
        if (!res.ok) {
          throw new Error(`Unable to fetch document image (${res.status}).`);
        }
        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        if (!revoked) {
          setPreviewUrl(objectUrl);
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      } catch (err) {
        if (!revoked && err.name !== 'AbortError') {
          setPreviewError(err.message || 'Failed to load stored document preview.');
        }
      } finally {
        if (!revoked) setPreviewLoading(false);
      }
    }

    loadPreview();

    return () => {
      revoked = true;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, activeDoc?.id, reviewerKey]);

  const handleUnlock = async (e) => {
    e.preventDefault();
    const trimmedKey = keyInput.trim();
    if (!trimmedKey) {
      setAuthError('Enter the demo reviewer key to inspect this application.');
      return;
    }
    await fetchDetail(trimmedKey);
  };

  const validateDecisionForm = () => {
    const errs = {};
    const trimmedName = reviewerName.trim();
    const trimmedNote = note.trim();

    if (trimmedName.length < 2 || trimmedName.length > 80) {
      errs.reviewerName = 'Enter your reviewer name (2 to 80 characters).';
    }
    if (trimmedNote.length < 10) {
      errs.note = `Write a review note of at least 10 characters (${10 - trimmedNote.length} more needed).`;
    } else if (trimmedNote.length > 1000) {
      errs.note = 'Review note must be 1000 characters or fewer.';
    }

    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  useEffect(() => {
    if (!showConfirmDialog) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isSubmitting) setShowConfirmDialog(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showConfirmDialog, isSubmitting]);

  const handleOpenConfirm = (e) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);
    if (validateDecisionForm()) {
      setShowConfirmDialog(true);
    }
  };

  const handleConfirmDecision = async () => {
    setIsSubmitting(true);
    setSubmitError(null);

    const trimmedName = reviewerName.trim();
    const trimmedNote = note.trim();
    sessionStorage.setItem(STORAGE_NAME, trimmedName);

    try {
      const res = await api.reviewDecision(reviewerKey, id, {
        action: selectedAction,
        note: trimmedNote,
        reviewerName: trimmedName
      });
      setShowConfirmDialog(false);
      setNote('');
      setSubmitSuccess(
        `Decision recorded: status is now ${res.application.status} (${statusCopy[res.application.status]?.label || res.application.status}).`
      );
      await fetchDetail(reviewerKey);
    } catch (err) {
      setShowConfirmDialog(false);
      setSubmitError(err.message || 'Unable to record decision.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const application = detail?.application;
  const customer = detail?.customer;
  const documents = detail?.documents || [];
  const events = detail?.events || [];
  const extraction = activeDoc?.extraction;
  const validation = activeDoc?.validation;
  const verification = activeDoc?.verification;
  const canDecide = application?.status === ApplicationStatus.UNDER_REVIEW;
  const selectedOption = ACTION_OPTIONS.find((o) => o.action === selectedAction) || ACTION_OPTIONS[0];

  const comparisonRows = [
    {
      field: 'Full Name',
      declared: customer?.fullName || '—',
      extracted: extraction?.fields?.fullName?.value ?? null,
      confidence: extraction?.fields?.fullName?.confidence,
      mismatch: (application?.reasonCodes || []).some((c) => c === 'NAME_MISMATCH' || c === 'NAME_PARTIAL_MATCH')
    },
    {
      field: 'Date of Birth',
      declared: customer?.dateOfBirth || '—',
      extracted: extraction?.fields?.dateOfBirth?.value ?? null,
      confidence: extraction?.fields?.dateOfBirth?.confidence,
      mismatch: (application?.reasonCodes || []).includes('DOB_MISMATCH')
    },
    {
      field: 'ID Number (Unmasked)',
      declared: 'Not collected at intake',
      extracted: extraction?.fields?.idNumber?.value ?? null,
      confidence: extraction?.fields?.idNumber?.confidence,
      mismatch: (application?.reasonCodes || []).includes('INVALID_ID_FORMAT')
    },
    {
      field: 'Gender',
      declared: 'Not collected at intake',
      extracted: extraction?.fields?.gender?.value ?? null,
      confidence: extraction?.fields?.gender?.confidence,
      mismatch: false
    }
  ];

  return (
    <AppLayout maxWidth="1280px">
      <style>{`
        .reviewer-split-grid {
          display: grid;
          grid-template-columns: minmax(320px, 440px) 1fr;
          gap: var(--space-6);
          align-items: start;
        }
        @media (max-width: 960px) {
          .reviewer-split-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* Top Breadcrumb & Context */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 'var(--space-4)',
          marginBottom: 'var(--space-6)'
        }}
      >
        <div>
          <Link to="/review" style={{ fontSize: 'var(--font-size-sm)', display: 'inline-block', marginBottom: '6px' }}>
            &larr; Back to Review Queue
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: 'var(--font-size-2xl)' }}>
              {customer?.fullName || 'Application Review'}
            </h1>
            {application && <StatusBadge status={application.status} />}
            <SimulatedTag text="DEMO REVIEWER" />
          </div>
          <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '4px' }}>
            Application ID: <span style={{ fontFamily: 'monospace' }}>{id}</span>
            {application && ` • Upload attempts: ${application.uploadAttempts} / 3`}
          </p>
        </div>

        {reviewerKey && (
          <div style={{ display: 'flex', gap: '8px' }}>
            <Link to={`/apply/${id}/status`} style={{ textDecoration: 'none' }}>
              <Button variant="outline" size="sm">
                View Customer Status Page
              </Button>
            </Link>
            <Button variant="outline" size="sm" onClick={() => fetchDetail(reviewerKey)} isLoading={isLoading}>
              Refresh Case
            </Button>
          </div>
        )}
      </div>

      {/* Inline Demo Key Gate if directly navigated without unlocked session */}
      {!reviewerKey ? (
        <div style={{ maxWidth: '500px', margin: 'var(--space-8) auto' }}>
          <Card>
            <CardHeader>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <CardTitle>Reviewer Verification Gate</CardTitle>
                <SimulatedTag text="SIMULATED" />
              </div>
              <CardDescription>
                Enter the demo reviewer key (`X-Reviewer-Key`) to view unmasked extracted fields and document images.
              </CardDescription>
            </CardHeader>
            <form onSubmit={handleUnlock} noValidate>
              <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                {authError && (
                  <Alert tone="danger" title="Access Denied">
                    {authError}
                  </Alert>
                )}
                <TextField
                  id="detail-reviewer-key"
                  name="reviewerKey"
                  type="password"
                  label="Demo Reviewer Key"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="Enter X-Reviewer-Key"
                  required
                  autoComplete="off"
                />
              </CardContent>
              <CardFooter style={{ justifyContent: 'flex-end' }}>
                <Button type="submit" variant="primary" isLoading={isLoading}>
                  Unlock Case
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>
      ) : isLoading && !detail ? (
        <div style={{ textAlign: 'center', padding: 'var(--space-12) 0' }}>
          <Spinner size="lg" color="var(--color-primary)" />
          <p style={{ marginTop: 'var(--space-4)' }}>Loading case detail and document checks...</p>
        </div>
      ) : loadError ? (
        <Alert tone="danger" title="Unable to Load Case">
          {loadError}
          <div style={{ marginTop: '12px' }}>
            <Button size="sm" variant="outline" onClick={() => fetchDetail(reviewerKey)}>
              Retry
            </Button>
          </div>
        </Alert>
      ) : detail ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {submitSuccess && (
            <Alert tone="success" title="Review Decision Recorded">
              {submitSuccess}
            </Alert>
          )}

          {/* Reason Summary Alert */}
          {(application?.reasonCodes || []).length > 0 && (
            <Alert
              tone={(application.reasonCodes || []).includes('SUSPECTED_INJECTION') ? 'danger' : 'warning'}
              title="Why this case requires human review"
            >
              <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>
                {application.reasonCodes.map((code) => (
                  <li key={code} style={{ marginBottom: '2px' }}>
                    <strong>{code}:</strong> {reasonCopy[code] || code}
                  </li>
                ))}
              </ul>
            </Alert>
          )}

          {/* Split View: Document Preview Left, Declared vs Extracted Right */}
          <div className="reviewer-split-grid">
            {/* Left Column: Private Document Image Preview & Applicant Contact */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
              <Card>
                <CardHeader>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                    <CardTitle style={{ fontSize: 'var(--font-size-lg)' }}>Submitted Document</CardTitle>
                    {activeDoc && (
                      activeDoc.aiMode === 'mock' ? (
                        <SimulatedTag text="SIMULATED AI" />
                      ) : (
                        <AiTag />
                      )
                    )}
                  </div>
                  <CardDescription>
                    Streamed via authenticated reviewer endpoint (`no-store`, never statically served).
                  </CardDescription>
                </CardHeader>

                <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                  {documents.length > 1 && (
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {documents.map((d, idx) => (
                        <Button
                          key={d.id}
                          type="button"
                          size="sm"
                          variant={idx === selectedDocIndex ? 'primary' : 'outline'}
                          onClick={() => setSelectedDocIndex(idx)}
                        >
                          Upload #{documents.length - idx}
                        </Button>
                      ))}
                    </div>
                  )}

                  {!activeDoc ? (
                    <Alert tone="info" title="No documents uploaded">
                      This application does not have any stored documents yet.
                    </Alert>
                  ) : (
                    <>
                      <div
                        style={{
                          minHeight: '240px',
                          backgroundColor: 'var(--color-surface-subtle)',
                          border: '1px solid var(--color-border)',
                          borderRadius: 'var(--radius-md)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          overflow: 'hidden',
                          padding: 'var(--space-3)'
                        }}
                      >
                        {previewLoading ? (
                          <div style={{ textAlign: 'center' }}>
                            <Spinner size="md" color="var(--color-primary)" />
                            <p style={{ fontSize: 'var(--font-size-xs)', marginTop: '8px' }}>Loading secure preview...</p>
                          </div>
                        ) : previewError ? (
                          <Alert tone="danger" title="Preview Unavailable">
                            {previewError}
                          </Alert>
                        ) : previewUrl ? (
                          <img
                            src={previewUrl}
                            alt={`Uploaded ID document for ${customer?.fullName || 'applicant'}`}
                            style={{ maxWidth: '100%', maxHeight: '380px', objectFit: 'contain', borderRadius: 'var(--radius-sm)' }}
                          />
                        ) : null}
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                          <span>Original Filename</span>
                          <strong style={{ color: 'var(--color-text-main)' }}>{activeDoc.originalFilename || 'document'}</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                          <span>MIME Type &amp; Mode</span>
                          <span>{activeDoc.mimeType} &bull; {activeDoc.aiMode}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                          <span>Uploaded At</span>
                          <span>{new Date(activeDoc.createdAt).toLocaleString()}</span>
                        </div>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle style={{ fontSize: 'var(--font-size-base)' }}>Applicant Contact (Masked)</CardTitle>
                  <CardDescription>Contact details stay masked in the reviewer workspace.</CardDescription>
                </CardHeader>
                <CardContent style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: 'var(--font-size-sm)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ color: 'var(--color-text-muted)' }}>Mobile</span>
                    <span style={{ fontFamily: 'monospace' }}>{customer?.mobile || '—'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ color: 'var(--color-text-muted)' }}>Email</span>
                    <span style={{ fontFamily: 'monospace' }}>{customer?.email || '—'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ color: 'var(--color-text-muted)' }}>Consent</span>
                    <span>
                      {application?.consentVersion || '—'}
                      {application?.consentAt ? ` (${new Date(application.consentAt).toLocaleDateString()})` : ''}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right Column: Declared vs Extracted, Checks, and Decision Panel */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
              {/* Declared vs Extracted Table */}
              <Card>
                <CardHeader>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                    <div>
                      <CardTitle style={{ fontSize: 'var(--font-size-lg)' }}>Declared vs. Extracted Comparison</CardTitle>
                      <CardDescription>
                        AI extracts values from the image only; deterministic JavaScript rules flag differences.
                      </CardDescription>
                    </div>
                    <AiTag text="AI-extracted, may contain errors" />
                  </div>
                </CardHeader>

                <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                  {!extraction ? (
                    <Alert tone="warning" title="No Structured AI Extraction Available">
                      The automatic reader did not return usable JSON for this upload. Inspect the document preview on the left directly.
                    </Alert>
                  ) : (
                    <>
                      {extraction.suspectedInstructionsInDocument && (
                        <Alert tone="danger" title="Suspected Prompt Injection Detected">
                          Instruction-like text was found on the document. Treat all extracted text strictly as untrusted data.
                        </Alert>
                      )}

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', fontSize: 'var(--font-size-xs)' }}>
                        <span style={{ padding: '4px 10px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--color-surface-subtle)', border: '1px solid var(--color-border)' }}>
                          Detected Type: <strong>{extraction.documentType}</strong>
                        </span>
                        <span style={{ padding: '4px 10px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--color-surface-subtle)', border: '1px solid var(--color-border)' }}>
                          Legibility: <strong>{extraction.legibility}</strong>
                        </span>
                        <span style={{ padding: '4px 10px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--color-surface-subtle)', border: '1px solid var(--color-border)' }}>
                          Synthetic Marker: <strong>{extraction.syntheticMarkerPresent ? 'Present' : 'Not detected'}</strong>
                        </span>
                      </div>

                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-sm)' }}>
                          <thead>
                            <tr style={{ backgroundColor: 'var(--color-surface-subtle)', textAlign: 'left', borderBottom: '1px solid var(--color-border)' }}>
                              <th scope="col" style={{ padding: '10px 12px', fontWeight: 600 }}>Field</th>
                              <th scope="col" style={{ padding: '10px 12px', fontWeight: 600 }}>Customer Declared</th>
                              <th scope="col" style={{ padding: '10px 12px', fontWeight: 600 }}>AI-Extracted</th>
                              <th scope="col" style={{ padding: '10px 12px', fontWeight: 600 }}>Confidence</th>
                            </tr>
                          </thead>
                          <tbody>
                            {comparisonRows.map((row) => (
                              <tr
                                key={row.field}
                                style={{
                                  borderBottom: '1px solid var(--color-border)',
                                  backgroundColor: row.mismatch ? 'var(--color-warning-bg)' : 'transparent'
                                }}
                              >
                                <td style={{ padding: '10px 12px', fontWeight: 600 }}>{row.field}</td>
                                <td style={{ padding: '10px 12px', color: 'var(--color-text-main)' }}>{row.declared}</td>
                                <td style={{ padding: '10px 12px', fontFamily: row.field.includes('ID') ? 'monospace' : 'inherit' }}>
                                  {row.extracted ?? <span style={{ color: 'var(--color-text-muted)', fontStyle: 'italic' }}>Missing (null)</span>}
                                  {row.mismatch && (
                                    <span style={{ marginLeft: '8px', fontSize: 'var(--font-size-xs)', fontWeight: 700, color: 'var(--color-warning)' }}>
                                      Mismatch
                                    </span>
                                  )}
                                </td>
                                <td style={{ padding: '10px 12px' }}>
                                  <ConfidenceMeter value={row.confidence} />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {(extraction.issues || []).length > 0 && (
                        <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                          <strong>Extraction notes:</strong>
                          <ul style={{ margin: '4px 0 0 18px' }}>
                            {extraction.issues.map((issue, i) => (
                              <li key={i}>{issue}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Deterministic Rules & Simulated Registry */}
              <Card>
                <CardHeader>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                    <div>
                      <CardTitle style={{ fontSize: 'var(--font-size-base)' }}>Rule Evaluation &amp; Simulated Registry</CardTitle>
                      <CardDescription>
                        Deterministic checks evaluate the extracted JSON without calling AI again.
                      </CardDescription>
                    </div>
                    {verification && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <SimulatedTag text="SIMULATED REGISTRY" />
                        <OutcomePill
                          result={
                            verification.result === 'MATCH'
                              ? 'PASS'
                              : verification.result === 'NOT_FOUND'
                              ? 'WARN'
                              : 'FAIL'
                          }
                        />
                      </div>
                    )}
                  </div>
                </CardHeader>

                <CardContent style={{ padding: 0 }}>
                  {verification && (
                    <div
                      style={{
                        padding: '10px 16px',
                        backgroundColor: 'var(--color-surface-subtle)',
                        borderBottom: '1px solid var(--color-border)',
                        fontSize: 'var(--font-size-xs)',
                        color: 'var(--color-text-muted)'
                      }}
                    >
                      Simulated registry lookup result: <strong style={{ color: 'var(--color-text-main)' }}>{verification.result}</strong>
                      {verification.checkedAt ? ` • Checked ${new Date(verification.checkedAt).toLocaleTimeString()}` : ''}
                    </div>
                  )}

                  {(validation?.checks || []).length === 0 ? (
                    <div style={{ padding: 'var(--space-4) var(--space-6)', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>
                      No rule checks recorded for this upload.
                    </div>
                  ) : (
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-sm)' }}>
                        <thead>
                          <tr style={{ backgroundColor: 'var(--color-surface-subtle)', textAlign: 'left', borderBottom: '1px solid var(--color-border)' }}>
                            <th scope="col" style={{ padding: '10px 16px', fontWeight: 600 }}>Rule</th>
                            <th scope="col" style={{ padding: '10px 16px', fontWeight: 600 }}>Result</th>
                            <th scope="col" style={{ padding: '10px 16px', fontWeight: 600 }}>Details</th>
                          </tr>
                        </thead>
                        <tbody>
                          {validation.checks.map((chk, idx) => (
                            <tr key={`${chk.ruleId}-${idx}`} style={{ borderBottom: '1px solid var(--color-border)' }}>
                              <td style={{ padding: '10px 16px', fontWeight: 600 }}>{chk.label || chk.ruleId}</td>
                              <td style={{ padding: '10px 16px' }}>
                                <OutcomePill result={chk.result} />
                              </td>
                              <td style={{ padding: '10px 16px', color: 'var(--color-text-muted)' }}>
                                <div>{chk.message}</div>
                                {(chk.expected || chk.found) && (
                                  <div style={{ fontSize: 'var(--font-size-xs)', marginTop: '2px' }}>
                                    Expected: <code>{chk.expected ?? '—'}</code> &bull; Found: <code>{chk.found ?? '—'}</code>
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Human Decision Panel */}
              <Card>
                <CardHeader>
                  <CardTitle style={{ fontSize: 'var(--font-size-lg)' }}>Human Verification Decision</CardTitle>
                  <CardDescription>
                    Only a human reviewer can set `NOT_PROCEEDING`. A written reason (minimum 10 characters) is always logged.
                  </CardDescription>
                </CardHeader>

                {!canDecide ? (
                  <CardContent>
                    <Alert tone="info" title="Decision Locked">
                      This application is currently <strong>{application?.status}</strong>. Only applications in{' '}
                      <strong>UNDER_REVIEW</strong> can receive a reviewer decision.
                    </Alert>
                  </CardContent>
                ) : (
                  <form onSubmit={handleOpenConfirm} noValidate>
                    <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
                      {submitError && (
                        <Alert tone="danger" title="Could Not Submit Decision">
                          {submitError}
                        </Alert>
                      )}

                      <TextField
                        id="decision-reviewer-name"
                        name="reviewerName"
                        label="Reviewer Name"
                        value={reviewerName}
                        onChange={(e) => {
                          setReviewerName(e.target.value);
                          if (formErrors.reviewerName) setFormErrors((prev) => ({ ...prev, reviewerName: undefined }));
                        }}
                        placeholder="e.g. Asha Kulkarni"
                        error={formErrors.reviewerName}
                        required
                      />

                      <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
                        <legend style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600, color: 'var(--color-text-main)', marginBottom: '8px' }}>
                          Select Decision Outcome <span style={{ color: 'var(--color-danger)' }} aria-hidden="true">*</span>
                        </legend>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                          {ACTION_OPTIONS.map((opt) => {
                            const active = selectedAction === opt.action;
                            return (
                              <label
                                key={opt.action}
                                style={{
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '6px',
                                  padding: 'var(--space-3)',
                                  borderRadius: 'var(--radius-md)',
                                  border: `2px solid ${active ? 'var(--color-primary)' : 'var(--color-border)'}`,
                                  backgroundColor: active ? 'var(--color-primary-light)' : 'var(--color-surface)',
                                  cursor: 'pointer'
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <input
                                    type="radio"
                                    name="reviewAction"
                                    value={opt.action}
                                    checked={active}
                                    onChange={() => setSelectedAction(opt.action)}
                                    style={{ accentColor: 'var(--color-primary)', width: '18px', height: '18px' }}
                                  />
                                  <span style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)', color: 'var(--color-text-main)' }}>
                                    {opt.title}
                                  </span>
                                </div>
                                <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', paddingLeft: '26px' }}>
                                  {opt.description}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <label
                          htmlFor="decision-note"
                          style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600, color: 'var(--color-text-main)' }}
                        >
                          Reviewer Note <span style={{ color: 'var(--color-danger)' }} aria-hidden="true">*</span>
                        </label>
                        <textarea
                          id="decision-note"
                          name="note"
                          rows={4}
                          value={note}
                          onChange={(e) => {
                            setNote(e.target.value);
                            if (formErrors.note) setFormErrors((prev) => ({ ...prev, note: undefined }));
                          }}
                          placeholder="Explain what you observed on the document and why you chose this outcome (minimum 10 characters)..."
                          aria-invalid={!!formErrors.note}
                          aria-describedby={formErrors.note ? 'decision-note-error' : 'decision-note-helper'}
                          style={{
                            fontFamily: 'inherit',
                            fontSize: 'var(--font-size-base)',
                            padding: '10px 14px',
                            borderRadius: 'var(--radius-md)',
                            border: `1px solid ${formErrors.note ? 'var(--color-danger)' : 'var(--color-border-strong)'}`,
                            backgroundColor: 'var(--color-surface)',
                            color: 'var(--color-text-main)',
                            resize: 'vertical'
                          }}
                        />
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                          {formErrors.note ? (
                            <span id="decision-note-error" role="alert" style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-danger)', fontWeight: 500 }}>
                              {formErrors.note}
                            </span>
                          ) : (
                            <span id="decision-note-helper" style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                              Saved to the audit trail (`review_events`).
                            </span>
                          )}
                          <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                            {note.trim().length} / 1000 characters
                          </span>
                        </div>
                      </div>
                    </CardContent>

                    <CardFooter style={{ justifyContent: 'flex-end' }}>
                      <Button type="submit" variant={selectedOption.variant}>
                        Review &amp; Confirm Decision
                      </Button>
                    </CardFooter>
                  </form>
                )}
              </Card>

              {/* Audit Trail */}
              {events.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle style={{ fontSize: 'var(--font-size-base)' }}>Audit History</CardTitle>
                    <CardDescription>Complete immutable log of status changes and reviewer decisions.</CardDescription>
                  </CardHeader>
                  <CardContent style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {events.map((ev) => (
                      <div
                        key={ev.id}
                        style={{
                          padding: '10px 14px',
                          backgroundColor: 'var(--color-surface-subtle)',
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--color-border)',
                          fontSize: 'var(--font-size-xs)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '8px'
                        }}
                      >
                        <div>
                          <strong>{ev.action}</strong>{' '}
                          <span style={{ color: 'var(--color-text-muted)' }}>
                            {ev.fromStatus ? `${ev.fromStatus} → ${ev.toStatus}` : ev.toStatus}
                          </span>
                          {ev.note && (
                            <div style={{ color: 'var(--color-text-main)', marginTop: '4px' }}>
                              &ldquo;{ev.note}&rdquo;
                            </div>
                          )}
                        </div>
                        <div style={{ color: 'var(--color-text-muted)', textAlign: 'right' }}>
                          <div>
                            {ev.actorRole}
                            {ev.actorName ? ` (${ev.actorName})` : ''}
                          </div>
                          <div>{new Date(ev.createdAt).toLocaleString()}</div>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Confirmation Dialog */}
      {showConfirmDialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-decision-title"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 'var(--space-4)',
            zIndex: 100
          }}
        >
          <div style={{ width: '100%', maxWidth: '480px' }}>
            <Card style={{ boxShadow: 'var(--shadow-lg)' }}>
              <CardHeader>
                <div id="confirm-decision-title">
                  <CardTitle>Confirm Reviewer Decision</CardTitle>
                </div>
                <CardDescription>
                  This transitions the application to <strong>{selectedOption.targetStatus}</strong> and logs an audit entry.
                </CardDescription>
              </CardHeader>
              <CardContent style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: 'var(--font-size-sm)' }}>
                <div>
                  <strong>Action:</strong> {selectedOption.title} ({selectedOption.action})
                </div>
                <div>
                  <strong>Reviewer:</strong> {reviewerName.trim()}
                </div>
                <div
                  style={{
                    padding: '10px 12px',
                    backgroundColor: 'var(--color-surface-subtle)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-md)'
                  }}
                >
                  <strong>Note:</strong> {note.trim()}
                </div>
              </CardContent>
              <CardFooter style={{ justifyContent: 'flex-end' }}>
                <Button variant="outline" onClick={() => setShowConfirmDialog(false)} disabled={isSubmitting}>
                  Cancel
                </Button>
                <Button variant={selectedOption.variant} onClick={handleConfirmDecision} isLoading={isSubmitting}>
                  Confirm &amp; Submit
                </Button>
              </CardFooter>
            </Card>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
