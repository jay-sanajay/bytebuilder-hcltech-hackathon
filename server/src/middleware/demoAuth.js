// Owned by User 2. SIMULATED reviewer authentication for the demo: one shared key in X-Reviewer-Key.
// This is NOT real authentication (no users, sessions or roles). A real deployment would use OIDC.
import { createHash, timingSafeEqual } from 'node:crypto';
import { AppError } from '@swasthya/shared';

const digest = (s) => createHash('sha256').update(String(s), 'utf8').digest();

/**
 * Returns middleware that allows only requests carrying the demo reviewer key.
 * An empty REVIEWER_DEMO_KEY rejects everything. Comparison is constant-time
 * (both sides are hashed first so lengths always match).
 */
export function requireReviewer(config) {
  const expected = config.reviewerDemoKey ? digest(config.reviewerDemoKey) : null;
  return function reviewerOnly(req, res, next) {
    const given = req.get('X-Reviewer-Key');
    if (!expected || !given || !timingSafeEqual(digest(given), expected)) {
      return next(new AppError('FORBIDDEN', 'Reviewer access only (simulated demo key).'));
    }
    return next();
  };
}
