import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectMediaType,
  extractRepoSlugFromSource,
  formatBytes,
  formatTime,
  getEqualizerPresetGains,
  normalizeReleaseTag,
  parseGitHubInput,
  parseJsonPlaylist,
  parseRawUrls,
} from './media';

test('detectMediaType identifies video and audio extensions', () => {
  assert.deepEqual(detectMediaType('clip.mp4'), { type: 'video', ext: 'MP4' });
  assert.deepEqual(detectMediaType('https://example.com/song.mp3?token=abc'), {
    type: 'audio',
    ext: 'MP3',
  });
  assert.equal(detectMediaType('README.md'), null);
});

test('formatTime and formatBytes format accurately', () => {
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(125), '02:05');
  assert.equal(formatTime(-5), '00:00');
  assert.equal(formatBytes(0), 'Không rõ dung lượng');
  assert.equal(formatBytes(1024 * 1024 * 5), '5.0 MB');
});

test('parseGitHubInput parses owner/repo, full URLs, and release tag URLs', () => {
  assert.deepEqual(parseGitHubInput('vu141285-commits/video'), {
    owner: 'vu141285-commits',
    repo: 'video',
  });
  assert.deepEqual(parseGitHubInput('https://github.com/vu141285-commits/video.git/'), {
    owner: 'vu141285-commits',
    repo: 'video',
  });
  assert.deepEqual(
    parseGitHubInput('https://github.com/vu141285-commits/phim/releases/tag/meocuocsong'),
    {
      owner: 'vu141285-commits',
      repo: 'phim',
      releaseTag: 'meocuocsong',
    }
  );
  assert.equal(normalizeReleaseTag(' releases/tag/meo cuoc song '), 'meo-cuoc-song');
  assert.equal(parseGitHubInput('invalid'), null);
});

test('getEqualizerPresetGains returns expected dB bands', () => {
  assert.deepEqual(getEqualizerPresetGains('flat'), [0, 0, 0]);
  assert.deepEqual(getEqualizerPresetGains('bass'), [8, 1, -1]);
});

test('parseJsonPlaylist and parseRawUrls parse media items cleanly', () => {
  const jsonItems = parseJsonPlaylist(
    JSON.stringify([
      { name: 'MV 1', url: 'https://example.com/mv1.mp4' },
      { name: 'Audio 1', url: 'https://example.com/song.mp3' },
    ]),
    'playlist.json'
  );
  assert.equal(jsonItems.length, 2);
  assert.equal(jsonItems[0].type, 'video');
  assert.equal(jsonItems[1].type, 'audio');

  const rawItems = parseRawUrls(
    'https://raw.githubusercontent.com/u/r/main/demo%20clip.mp4\nhttps://raw.githubusercontent.com/u/r/main/track.flac'
  );
  assert.equal(rawItems.length, 2);
  assert.equal(rawItems[0].name, 'demo clip.mp4');
  assert.equal(rawItems[1].ext, 'FLAC');

  assert.equal(extractRepoSlugFromSource('vu141285-commits/video (Private)'), 'vu141285-commits/video');
});
