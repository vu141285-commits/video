import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  decryptSessionPayload,
  encryptSessionPayload,
  isAllowedGitHubStreamUrl,
  parseCookieHeader,
  type SessionPayload,
} from './sessionCrypto';

test('encryptSessionPayload and decryptSessionPayload round-trip securely', () => {
  const key = crypto.randomBytes(32);
  const payload: SessionPayload = {
    token: 'ghp_exampletoken123456',
    authScheme: 'Bearer',
    user: {
      login: 'vu141285-commits',
      name: 'Vu',
      avatarUrl: 'https://avatars.githubusercontent.com/u/1?v=4',
    },
    autoLogin: true,
    savedAt: 1700000000000,
  };

  const encrypted = encryptSessionPayload(payload, key);
  const decrypted = decryptSessionPayload(encrypted, key);
  assert.deepEqual(decrypted, payload);

  const wrongKey = crypto.randomBytes(32);
  assert.equal(decryptSessionPayload(encrypted, wrongKey), null);
  assert.equal(decryptSessionPayload('tampered.string', key), null);
});

test('parseCookieHeader extracts decoded cookies', () => {
  const parsed = parseCookieHeader('foo=bar; gitstream_session=abc%2B123; theme=dark');
  assert.equal(parsed.foo, 'bar');
  assert.equal(parsed.gitstream_session, 'abc+123');
  assert.equal(parsed.theme, 'dark');
});

test('isAllowedGitHubStreamUrl blocks non-GitHub or non-HTTPS URLs', () => {
  assert.equal(isAllowedGitHubStreamUrl('https://api.github.com/repos/a/b/contents/v.mp4'), true);
  assert.equal(isAllowedGitHubStreamUrl('https://raw.githubusercontent.com/a/b/main/v.mp4'), true);
  assert.equal(
    isAllowedGitHubStreamUrl('https://github.com/vu141285-commits/phim/releases/download/meocuocsong/670.mp4'),
    true
  );
  assert.equal(isAllowedGitHubStreamUrl('https://github.com/vu141285-commits/phim'), false);
  assert.equal(isAllowedGitHubStreamUrl('http://api.github.com/repos/a/b'), false);
  assert.equal(isAllowedGitHubStreamUrl('https://evil.example.com/secret'), false);
});
