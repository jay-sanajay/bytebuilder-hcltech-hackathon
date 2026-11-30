import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { reasonCopy } from '@swasthya/shared';
import AppLayout from '../../components/layout/AppLayout.jsx';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui/Card.jsx';
import TextField from '../../components/ui/TextField.jsx';
import Button from '../../components/ui/Button.jsx';
import Alert from '../../components/ui/Alert.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import SimulatedTag from '../../components/ui/SimulatedTag.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { api, ApiError } from '../../api/client.js';

const STORAGE_KEY = 'swasthya_reviewer_key';
const STORAGE_NAME = 'swasthya_reviewer_name';

function formatRelativeTime(iso) {
  if (!iso) return '—';
  const diffMs = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return 'Just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60}m ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function ReviewQueue() {
  const [reviewerKey, setReviewerKey] = useState(() => sessionStorage.getItem(STORAGE_KEY) || '');
  const [reviewerName, setReviewerName] = useState(() => sessionStorage.getItem(STORAGE_NAME) || '');
  const [keyInput, setKeyInput] = useState('');
  const [nameInput, setNameInput] = useState(() => sessionStorage.getItem(STORAGE_NAME) || '');

  const [items, setItems] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [reasonFilter, setReasonFilter] = useState('ALL');

  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [loadError, setLoadError] = useState(null);

  const loadQueue = useCallback(async (activeKey) => {
    const token = (activeKey ?? reviewerKey).trim();
    if (!token) {
      setIsUnlocked(false);
      return;
    }

    setIsLoading(true);
    setAuthError(null);
    setLoadError(null);

    try {
      const res = await api.reviewQueue(token);
      sessionStorage.setItem(STORAGE_KEY, token);
      setReviewerKey(token);
      setItems(res.items || []);
      setIsUnlocked(true);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'FORBIDDEN') {
        sessionStorage.removeItem(STORAGE_KEY);
        setReviewerKey('');
        setIsUnlocked(false);
        setAuthError(err.message || 'Invalid demo reviewer key. Please check REVIEWER_DEMO_KEY on the server.');
      } else {
        setLoadError(err.message || 'Unable to load the review queue.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [reviewerKey]);

  useEffect(() => {
    if (reviewerKey) {
      loadQueue(reviewerKey);
    }
    // Run once on mount if a key is already stored in sessionStorage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUnlock = async (e) => {
    e.preventDefault();
    const trimmedKey = keyInput.trim();
    const trimmedName = nameInput.trim();
    if (!trimmedKey) {
      setAuthError('Enter the demo reviewer key to continue.');
      return;
    }
    if (trimmedName) {
      sessionStorage.setItem(STORAGE_NAME, trimmedName);
      setReviewerName(trimmedName);
    }
    await loadQueue(trimmedKey);
  };

  const handleLock = () => {
    sessionStorage.removeItem(STORAGE_KEY);
    setReviewerKey('');
    setKeyInput('');
    setItems([]);
    setIsUnlocked(false);
    setAuthError(null);
    setLoadError(null);
  };

  const availableReasons = useMemo(() => {
    const codes = new Set();
    for (const item of items) {
      for (const code of item.reasonCodes || []) {
        codes.add(code);
      }
    }
    return Array.from(codes).sort();
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchesReason = reasonFilter === 'ALL' || (item.reasonCodes || []).includes(reasonFilter);
      if (!matchesReason) return false;
      if (!q) return true;
      return (
        item.customerName?.toLowerCase().includes(q) ||
        item.applicationId?.toLowerCase().includes(q) ||
        (item.reasonCodes || []).some((code) => code.toLowerCase().includes(q))
      );
    });
  }, [items, searchQuery, reasonFilter]);

  return (
    <AppLayout maxWidth="1280px">
      <style>{`
        .reviewer-queue-table-wrap { display: block; }
        .reviewer-queue-cards-wrap { display: none; }
        @media (max-width: 767px) {
          .reviewer-queue-table-wrap { display: none; }
          .reviewer-queue-cards-wrap { display: flex; flex-direction: column; gap: var(--space-4); }
        }
      `}</style>

      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 'var(--space-4)',
          marginBottom: 'var(--space-6)'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: 'var(--space-2)' }}>
            <SimulatedTag text="SIMULATED" title="Reviewer access uses a shared demo key header (X-Reviewer-Key)" />
            <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
              Demo reviewer access, simulated
            </span>
          </div>
          <h1>KYC Verification Officer Queue</h1>
          <p style={{ marginTop: 'var(--space-1)', fontSize: 'var(--font-size-sm)' }}>
            Applications routed for human judgment (oldest first). Automated checks never reject an applicant.
          </p>
        </div>

        {isUnlocked && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {reviewerName && (
              <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                Signed in as <strong>{reviewerName}</strong>
              </span>
            )}
            <Button variant="outline" size="sm" onClick={() => loadQueue(reviewerKey)} isLoading={isLoading}>
              Refresh Queue
            </Button>
            <Button variant="ghost" size="sm" onClick={handleLock}>
              Lock Portal
            </Button>
          </div>
        )}
      </div>

      {!isUnlocked ? (
        <div style={{ maxWidth: '520px', margin: 'var(--space-8) auto' }}>
          <Card>
            <CardHeader>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                <CardTitle>Reviewer Portal Gate</CardTitle>
                <SimulatedTag text="SIMULATED AUTH" />
              </div>
              <CardDescription>
                Enter the demo reviewer passcode configured on the server (`REVIEWER_DEMO_KEY`) to inspect flagged applications.
              </CardDescription>
            </CardHeader>

            <form onSubmit={handleUnlock} noValidate>
              <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                {authError && (
                  <Alert tone="danger" title="Access Denied">
                    {authError}
                  </Alert>
                )}

                {loadError && (
                  <Alert tone="danger" title="Connection Error">
                    {loadError}
                  </Alert>
                )}

                <TextField
                  id="reviewer-name"
                  name="reviewerName"
                  label="Reviewer Name"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g. Asha Kulkarni"
                  helperText="Recorded in the audit trail when you submit a review decision."
                  autoComplete="name"
                />

                <TextField
                  id="reviewer-demo-key"
                  name="reviewerKey"
                  type="password"
                  label="Demo Reviewer Key"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="Enter X-Reviewer-Key"
                  helperText="Simulated demo-only access control. Sent in the X-Reviewer-Key request header."
                  required
                  autoComplete="off"
                />
              </CardContent>

              <CardFooter style={{ justifyContent: 'flex-end' }}>
                <Button type="submit" variant="primary" isLoading={isLoading}>
                  Unlock Review Queue
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {loadError && (
            <Alert tone="danger" title="Unable to Refresh Queue">
              {loadError}
            </Alert>
          )}

          {/* Filter & Summary Bar */}
          <Card>
            <CardContent style={{ padding: 'var(--space-4) var(--space-6)' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 'var(--space-4)'
                }}
              >
                <div style={{ flex: '1 1 260px', maxWidth: '380px' }}>
                  <TextField
                    id="queue-search"
                    name="queueSearch"
                    label="Search Queue"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Applicant name, ID, or reason code..."
                  />
                </div>

                <div style={{ flex: '0 1 260px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label
                    htmlFor="reason-filter"
                    style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600, color: 'var(--color-text-main)' }}
                  >
                    Filter by Flag
                  </label>
                  <select
                    id="reason-filter"
                    value={reasonFilter}
                    onChange={(e) => setReasonFilter(e.target.value)}
                    style={{
                      fontFamily: 'inherit',
                      fontSize: 'var(--font-size-sm)',
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-border-strong)',
                      backgroundColor: 'var(--color-surface)',
                      color: 'var(--color-text-main)',
                      minHeight: '44px'
                    }}
                  >
                    <option value="ALL">All Waiting Cases ({items.length})</option>
                    {availableReasons.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)', paddingBottom: '10px' }}>
                  Showing <strong>{filteredItems.length}</strong> of <strong>{items.length}</strong> under review
                </div>
              </div>
            </CardContent>
          </Card>

          {isLoading && items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 'var(--space-12) 0' }}>
              <Spinner size="lg" color="var(--color-primary)" />
              <p style={{ marginTop: 'var(--space-4)', color: 'var(--color-text-muted)' }}>
                Loading applications awaiting review...
              </p>
            </div>
          ) : filteredItems.length === 0 ? (
            <Card>
              <CardContent style={{ textAlign: 'center', padding: 'var(--space-10) var(--space-6)' }}>
                <h2 style={{ fontSize: 'var(--font-size-xl)', marginBottom: 'var(--space-2)' }}>
                  {items.length === 0 ? 'No applications waiting for review' : 'No matching cases'}
                </h2>
                <p style={{ fontSize: 'var(--font-size-sm)', maxWidth: '520px', margin: '0 auto var(--space-6)' }}>
                  {items.length === 0
                    ? 'Applications appear here when deterministic rules detect a name/DOB mismatch, low confidence, AI error, 3rd upload attempt, or suspected prompt injection.'
                    : 'Clear the search or flag filter to see all cases currently in UNDER_REVIEW.'}
                </p>
                {items.length === 0 ? (
                  <Link to="/apply" style={{ textDecoration: 'none' }}>
                    <Button variant="secondary" size="sm">
                      Open Customer Intake Flow
                    </Button>
                  </Link>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearchQuery('');
                      setReasonFilter('ALL');
                    }}
                  >
                    Clear Filters
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="reviewer-queue-table-wrap">
                <Card>
                  <CardContent style={{ padding: 0 }}>
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-sm)' }}>
                        <thead>
                          <tr
                            style={{
                              backgroundColor: 'var(--color-surface-subtle)',
                              textAlign: 'left',
                              borderBottom: '1px solid var(--color-border)'
                            }}
                          >
                            <th scope="col" style={{ padding: '12px 16px', fontWeight: 600 }}>Applicant</th>
                            <th scope="col" style={{ padding: '12px 16px', fontWeight: 600 }}>Status</th>
                            <th scope="col" style={{ padding: '12px 16px', fontWeight: 600 }}>Reason Flags</th>
                            <th scope="col" style={{ padding: '12px 16px', fontWeight: 600 }}>Waiting</th>
                            <th scope="col" style={{ padding: '12px 16px', fontWeight: 600, textAlign: 'right' }}>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredItems.map((item) => (
                            <tr key={item.applicationId} style={{ borderBottom: '1px solid var(--color-border)' }}>
                              <td style={{ padding: '14px 16px', verticalAlign: 'top' }}>
                                <div style={{ fontWeight: 600, color: 'var(--color-text-main)' }}>
                                  {item.customerName}
                                </div>
                                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', fontFamily: 'monospace', marginTop: '2px' }}>
                                  {item.applicationId.slice(0, 8)}&hellip;
                                </div>
                              </td>
                              <td style={{ padding: '14px 16px', verticalAlign: 'top' }}>
                                <StatusBadge status={item.status} />
                              </td>
                              <td style={{ padding: '14px 16px', verticalAlign: 'top' }}>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                  {(item.reasonCodes || []).length === 0 ? (
                                    <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-xs)' }}>
                                      Manual check requested
                                    </span>
                                  ) : (
                                    item.reasonCodes.map((code) => (
                                      <span
                                        key={code}
                                        title={reasonCopy[code] || code}
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          padding: '2px 8px',
                                          borderRadius: 'var(--radius-sm)',
                                          fontSize: 'var(--font-size-xs)',
                                          fontWeight: 600,
                                          backgroundColor:
                                            code === 'SUSPECTED_INJECTION'
                                              ? 'var(--color-danger-bg)'
                                              : 'var(--color-warning-bg)',
                                          color:
                                            code === 'SUSPECTED_INJECTION'
                                              ? 'var(--color-danger)'
                                              : 'var(--color-warning)',
                                          border: `1px solid ${
                                            code === 'SUSPECTED_INJECTION'
                                              ? 'var(--color-danger-border)'
                                              : 'var(--color-warning-border)'
                                          }`
                                        }}
                                      >
                                        {code}
                                      </span>
                                    ))
                                  )}
                                </div>
                              </td>
                              <td style={{ padding: '14px 16px', verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                                <div style={{ fontWeight: 600, color: 'var(--color-text-main)' }}>
                                  {formatRelativeTime(item.updatedAt)}
                                </div>
                                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                                  {new Date(item.updatedAt).toLocaleString()}
                                </div>
                              </td>
                              <td style={{ padding: '14px 16px', verticalAlign: 'top', textAlign: 'right' }}>
                                <Link to={`/review/${item.applicationId}`} style={{ textDecoration: 'none' }}>
                                  <Button variant="primary" size="sm">
                                    Inspect Case &rarr;
                                  </Button>
                                </Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Mobile Card View (< 768px) */}
              <div className="reviewer-queue-cards-wrap">
                {filteredItems.map((item) => (
                  <Card key={item.applicationId}>
                    <CardHeader>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                        <CardTitle style={{ fontSize: 'var(--font-size-lg)' }}>{item.customerName}</CardTitle>
                        <StatusBadge status={item.status} />
                      </div>
                      <CardDescription>
                        ID: <span style={{ fontFamily: 'monospace' }}>{item.applicationId.slice(0, 8)}&hellip;</span> &bull; Waiting {formatRelativeTime(item.updatedAt)}
                      </CardDescription>
                    </CardHeader>
                    <CardContent style={{ paddingTop: 'var(--space-2)' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {(item.reasonCodes || []).map((code) => (
                          <span
                            key={code}
                            style={{
                              padding: '2px 8px',
                              borderRadius: 'var(--radius-sm)',
                              fontSize: 'var(--font-size-xs)',
                              fontWeight: 600,
                              backgroundColor:
                                code === 'SUSPECTED_INJECTION' ? 'var(--color-danger-bg)' : 'var(--color-warning-bg)',
                              color:
                                code === 'SUSPECTED_INJECTION' ? 'var(--color-danger)' : 'var(--color-warning)',
                              border: `1px solid ${
                                code === 'SUSPECTED_INJECTION'
                                  ? 'var(--color-danger-border)'
                                  : 'var(--color-warning-border)'
                              }`
                            }}
                          >
                            {code}
                          </span>
                        ))}
                      </div>
                    </CardContent>
                    <CardFooter>
                      <Link to={`/review/${item.applicationId}`} style={{ width: '100%', textDecoration: 'none' }}>
                        <Button variant="primary" fullWidth>
                          Inspect Case &rarr;
                        </Button>
                      </Link>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </AppLayout>
  );
}
