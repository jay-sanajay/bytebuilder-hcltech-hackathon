// PLACEHOLDER owned by User 2.
// SIMULATED reviewer auth: compare X-Reviewer-Key with config.reviewerDemoKey using crypto.timingSafeEqual.
// Missing/wrong key -> AppError('FORBIDDEN'). Empty REVIEWER_DEMO_KEY must reject everything.
import { AppError } from '@swasthya/shared';

/** Returns middleware that allows only the demo reviewer. */
export function requireReviewer(config) {
  throw new AppError('NOT_IMPLEMENTED', 'requireReviewer is not implemented yet (User 2).');
}
