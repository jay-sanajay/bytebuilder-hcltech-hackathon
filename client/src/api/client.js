// The ONLY place the browser talks to the API (User 1 owns this file).
// Every failure is thrown as ApiError with the server's error schema: { code, message, details, requestId }.
const BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  constructor({ code, message, details, requestId }, status) {
    super(message);
    this.code = code;
    this.details = details ?? {};
    this.requestId = requestId;
    this.status = status;
  }
}

async function request(path, { method = 'GET', body, headers = {}, form } = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: form ? headers : { 'Content-Type': 'application/json', ...headers },
      body: form ?? (body === undefined ? undefined : JSON.stringify(body))
    });
  } catch {
    throw new ApiError({ code: 'NETWORK_ERROR', message: 'Cannot reach the server. Check your connection and try again.' }, 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.error ?? { code: 'INTERNAL_ERROR', message: 'Unexpected response from the server.' }, res.status);
  }
  return data;
}

const reviewerHeaders = (key) => ({ 'X-Reviewer-Key': key });

export const api = {
  health: () => request('/health'),

  // Customer journey
  createApplication: (payload) => request('/applications', { method: 'POST', body: payload }),
  giveConsent: (id, consentVersion = 'v1') =>
    request(`/applications/${id}/consent`, { method: 'POST', body: { consentVersion, accepted: true } }),
  getApplication: (id) => request(`/applications/${id}`),
  uploadDocument: (id, file, docType = 'ID_PROOF') => {
    const form = new FormData();
    form.append('file', file);
    form.append('docType', docType);
    return request(`/applications/${id}/documents`, { method: 'POST', form });
  },

  // Reviewer (SIMULATED demo-key access)
  reviewQueue: (key) => request('/review/queue', { headers: reviewerHeaders(key) }),
  reviewDetail: (key, id) => request(`/review/applications/${id}`, { headers: reviewerHeaders(key) }),
  reviewDocumentUrl: (id, docId) => `${BASE}/review/applications/${id}/documents/${docId}/file`,
  reviewDecision: (key, id, { action, note, reviewerName }) =>
    request(`/review/applications/${id}/decision`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...reviewerHeaders(key) },
      body: { action, note, reviewerName }
    })
};
