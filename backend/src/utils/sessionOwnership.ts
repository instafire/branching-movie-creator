import { queryOne } from '../config/database.js';

export type QueryOneFn = <T = any>(text: string, params?: any[]) => Promise<T | null>;

/**
 * Ownership predicate for viewer sessions, matching the codebase norm used
 * by projects/nodes/edges/media: a session is only visible to the user who
 * owns the project the session belongs to. Returns the session row (with
 * project_title) when the session exists AND its project is owned by
 * `userId`; returns null otherwise, so callers answer 404 for both
 * "no such session" and "someone else's session" (no existence leak).
 *
 * The query function is injectable so the predicate can be unit-tested
 * without a live Postgres.
 */
export async function findOwnedSession(
  sessionId: string,
  userId: string,
  queryOneFn: QueryOneFn = queryOne
) {
  return queryOneFn(
    `SELECT vs.*, p.title as project_title
     FROM viewer_sessions vs
     JOIN projects p ON p.id = vs.project_id
     WHERE vs.id = $1 AND p.user_id = $2`,
    [sessionId, userId]
  );
}
