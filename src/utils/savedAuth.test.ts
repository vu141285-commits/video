import test from 'node:test';
import assert from 'node:assert/strict';
import {
  maskToken,
  normalizeToken,
  removeSavedAccount,
  resolveAutoLoginAccount,
  upsertSavedAccount,
} from './savedAuth';
import type { SavedGitHubAccount } from '../types/media';

const sampleAccount = (login: string, lastUsedAt: number): SavedGitHubAccount => ({
  login,
  name: login,
  avatarUrl: `https://avatars.githubusercontent.com/${login}`,
  token: `ghp_testtoken_${login}_123456`,
  authScheme: 'Bearer',
  savedAt: 1000,
  lastUsedAt,
});

test('normalizeToken strips whitespace and maskToken hides middle characters', () => {
  assert.equal(normalizeToken('  ghp_12345 67890  '), 'ghp_1234567890');
  assert.equal(maskToken('ghp_1234567890abcdef'), 'ghp_12••••cdef');
  assert.equal(maskToken('short'), '••••••••');
});

test('upsertSavedAccount deduplicates case-insensitively and puts latest first', () => {
  const list = [sampleAccount('alice', 100), sampleAccount('bob', 200)];
  const updated = upsertSavedAccount(list, sampleAccount('Alice', 300));
  assert.equal(updated.length, 2);
  assert.equal(updated[0].login, 'Alice');
  assert.equal(updated[1].login, 'bob');
});

test('removeSavedAccount deletes matching login', () => {
  const list = [sampleAccount('alice', 100), sampleAccount('bob', 200)];
  const remaining = removeSavedAccount(list, 'ALICE');
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].login, 'bob');
});

test('resolveAutoLoginAccount picks active login or most recently used', () => {
  const list = [sampleAccount('alice', 100), sampleAccount('bob', 250)];
  assert.equal(resolveAutoLoginAccount(list, 'alice', true)?.login, 'alice');
  assert.equal(resolveAutoLoginAccount(list, null, true)?.login, 'bob');
  assert.equal(resolveAutoLoginAccount(list, 'alice', false), null);
});
