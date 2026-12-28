import { test } from 'node:test';
import assert from 'node:assert/strict';

// Must be set before importing the module under test (it reads the secret
// at module load, like the production code does).
process.env.JWT_SECRET = 'ws-test-secret';

const jwt = (await import('jsonwebtoken')).default;
const { authenticateToken, userOwnsProject } = await import('../src/websocket/auth.js');
const { pool } = await import('../src/config/database.js');

const SECRET = 'ws-test-secret';

test('accepts a valid token and returns its userId', () => {
  const token = jwt.sign({ userId: 'user-1' }, SECRET);
  assert.equal(authenticateToken(token), 'user-1');
});

test('rejects a missing token (null, undefined, empty)', () => {
  assert.equal(authenticateToken(null), null);
  assert.equal(authenticateToken(undefined), null);
  assert.equal(authenticateToken(''), null);
});

test('rejects a malformed token', () => {
  assert.equal(authenticateToken('not-a-jwt'), null);
});

test('rejects a token signed with the wrong secret', () => {
  const token = jwt.sign({ userId: 'user-1' }, 'some-other-secret');
  assert.equal(authenticateToken(token), null);
});

test('rejects an expired token', () => {
  const token = jwt.sign({ userId: 'user-1' }, SECRET, { expiresIn: -10 });
  assert.equal(authenticateToken(token), null);
});

test('rejects a valid token without a userId claim', () => {
  const token = jwt.sign({ sub: 'user-1' }, SECRET);
  assert.equal(authenticateToken(token), null);
});

test('userOwnsProject is true when the ownership query finds a row', async () => {
  const calls: { text: string; params?: any[] }[] = [];
  const fakeQuery = async (text: string, params?: any[]) => {
    calls.push({ text, params });
    return [{ id: 'proj-1' }];
  };
  assert.equal(await userOwnsProject('user-1', 'proj-1', fakeQuery as any), true);
  assert.match(calls[0].text, /FROM projects WHERE id = \$1 AND user_id = \$2/);
  assert.deepEqual(calls[0].params, ['proj-1', 'user-1']);
});

test('userOwnsProject is false when the caller does not own the project', async () => {
  const fakeQuery = async () => [];
  assert.equal(await userOwnsProject('user-2', 'proj-1', fakeQuery as any), false);
});

test('cleanup: close pool', async () => {
  await pool.end();
});
