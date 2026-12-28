import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findOwnedSession, type QueryOneFn } from '../src/utils/sessionOwnership.js';
import { pool } from '../src/config/database.js';

// Fake queryOne that emulates the JOIN + ownership filter against an
// in-memory dataset, and records the SQL/params it was called with.
function fakeDb(sessions: Record<string, { project_id: string }>,
                projects: Record<string, { user_id: string; title: string }>) {
  const calls: { text: string; params?: any[] }[] = [];
  const fn: QueryOneFn = async (text: string, params?: any[]) => {
    calls.push({ text, params });
    const [sessionId, userId] = params as [string, string];
    const session = sessions[sessionId];
    if (!session) return null;
    const project = projects[session.project_id];
    if (!project || project.user_id !== userId) return null;
    return { id: sessionId, project_id: session.project_id, project_title: project.title };
  };
  return { fn, calls };
}

const sessions = { 'sess-1': { project_id: 'proj-1' } };
const projects = { 'proj-1': { user_id: 'user-1', title: 'My Movie' } };

test('returns the session when the caller owns its project', async () => {
  const { fn } = fakeDb(sessions, projects);
  const row: any = await findOwnedSession('sess-1', 'user-1', fn);
  assert.ok(row);
  assert.equal(row.id, 'sess-1');
  assert.equal(row.project_id, 'proj-1');
  assert.equal(row.project_title, 'My Movie');
});

test('returns null when the session belongs to another user', async () => {
  const { fn } = fakeDb(sessions, projects);
  const row = await findOwnedSession('sess-1', 'user-2', fn);
  assert.equal(row, null);
});

test('returns null for a missing session', async () => {
  const { fn } = fakeDb(sessions, projects);
  const row = await findOwnedSession('nope', 'user-1', fn);
  assert.equal(row, null);
});

test('predicate filters on project ownership in SQL with (sessionId, userId) params', async () => {
  const { fn, calls } = fakeDb(sessions, projects);
  await findOwnedSession('sess-1', 'user-1', fn);
  assert.equal(calls.length, 1);
  assert.match(calls[0].text, /JOIN projects p ON p\.id = vs\.project_id/);
  assert.match(calls[0].text, /p\.user_id = \$2/);
  assert.deepEqual(calls[0].params, ['sess-1', 'user-1']);
});

test('cleanup: close pool', async () => {
  await pool.end();
});
