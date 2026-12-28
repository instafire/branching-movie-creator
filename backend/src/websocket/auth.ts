import jwt from 'jsonwebtoken';
import { query } from '../config/database.js';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';

export type QueryFn = <T = any>(text: string, params?: any[]) => Promise<T[]>;

/**
 * Authenticate a WebSocket connection token. Returns the user id from a
 * valid JWT, or null when the token is missing, malformed, expired, or
 * signed with the wrong secret. WebSocket connections MUST be rejected
 * when this returns null — there is no anonymous mode.
 */
export function authenticateToken(token: string | null | undefined): string | null {
  if (!token) {
    return null;
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId?: string };
    return typeof decoded.userId === 'string' && decoded.userId.length > 0
      ? decoded.userId
      : null;
  } catch {
    return null;
  }
}

/**
 * Project-ownership check for room joins, same predicate shape as the REST
 * routers (`p.user_id = caller`). The query function is injectable so the
 * check can be unit-tested without a live Postgres.
 */
export async function userOwnsProject(
  userId: string,
  projectId: string,
  queryFn: QueryFn = query
): Promise<boolean> {
  const rows = await queryFn(
    'SELECT id FROM projects WHERE id = $1 AND user_id = $2',
    [projectId, userId]
  );
  return rows.length > 0;
}
