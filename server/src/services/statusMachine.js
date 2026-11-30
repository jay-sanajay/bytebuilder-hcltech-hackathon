import { ApplicationStatus as S, ActorRole, AppError } from '@swasthya/shared';

/**
 * The ONLY place an application's status changes.
 * Each allowed edge names who may trigger it. Anything else is INVALID_STATE_TRANSITION (409).
 * NOT_PROCEEDING can only be set by a REVIEWER: the system never rejects anyone automatically.
 */
export const TRANSITIONS = Object.freeze([
  { from: S.DRAFT, to: S.CONSENT_GIVEN, actors: [ActorRole.CUSTOMER] },
  { from: S.CONSENT_GIVEN, to: S.PROCESSING, actors: [ActorRole.CUSTOMER] },
  { from: S.ACTION_REQUIRED, to: S.PROCESSING, actors: [ActorRole.CUSTOMER] },
  { from: S.PROCESSING, to: S.CHECKS_COMPLETE, actors: [ActorRole.SYSTEM] },
  { from: S.PROCESSING, to: S.ACTION_REQUIRED, actors: [ActorRole.SYSTEM] },
  { from: S.PROCESSING, to: S.UNDER_REVIEW, actors: [ActorRole.SYSTEM] },
  { from: S.UNDER_REVIEW, to: S.CHECKS_COMPLETE, actors: [ActorRole.REVIEWER] },
  { from: S.UNDER_REVIEW, to: S.ACTION_REQUIRED, actors: [ActorRole.REVIEWER] },
  { from: S.UNDER_REVIEW, to: S.NOT_PROCEEDING, actors: [ActorRole.REVIEWER] }
]);

export function canTransition(from, to, actorRole) {
  return TRANSITIONS.some((t) => t.from === from && t.to === to && t.actors.includes(actorRole));
}

export function assertTransition(from, to, actorRole) {
  if (!canTransition(from, to, actorRole)) {
    throw new AppError('INVALID_STATE_TRANSITION',
      `Cannot move an application from ${from} to ${to} as ${actorRole}.`,
      { from, to, actorRole });
  }
}

/**
 * Apply a transition atomically: compare-and-set the status and write one review_events row.
 * @param repos  repositories from createRepositories()
 * @param app    the application as last read
 * @param to     target status
 * @param meta   { actorRole, actorName, action, note, patch }
 */
export async function transition(repos, app, to, meta) {
  assertTransition(app.status, to, meta.actorRole);
  return repos.db.tx(async (q) => {
    const updated = await repos.applications.updateIfStatus(app.id, app.status, { ...(meta.patch ?? {}), status: to }, q);
    if (!updated) {
      throw new AppError('INVALID_STATE_TRANSITION',
        'The application changed while this action was running. Reload and try again.',
        { expectedStatus: app.status });
    }
    await repos.events.insert({
      applicationId: app.id,
      actorRole: meta.actorRole,
      actorName: meta.actorName ?? null,
      action: meta.action,
      fromStatus: app.status,
      toStatus: to,
      note: meta.note ?? null
    }, q);
    return updated;
  });
}
