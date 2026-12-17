import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChunkRanges,
  buildGitHubUploadPath,
  buildTrackDownloadUrl,
  CHUNK_UPLOAD_CONCURRENCY,
  createLocalMediaTracks,
  encodeGitHubPathSegments,
  FILE_UPLOAD_CONCURRENCY,
  findMatchingReleaseAssetId,
  formatTransferRate,
  normalizeGitHubAssetKey,
  summarizeBatchProgress,
  toSafeGitHubAssetFilename,
  UPLOAD_CHUNK_SIZE,
} from './upload';

test('normalizeGitHubAssetKey and findMatchingReleaseAssetId match GitHub sanitized asset names', () => {
  const existing = new Map<string, number>([
    ['Water.fan.-.Free.energy.fan.device.from.water.mp4', 896261769],
    ['Free.Hot.water.of.all.time.This.NEW.WAY.is.worth.learning.for.everyone.mp4', 896261091],
    ['Di.u.r.t.nh.nh.ng.tuy.t.v.i.mp4', 1001],
  ]);

  assert.equal(
    normalizeGitHubAssetKey('Water fan – Free energy fan device from water.mp4'),
    normalizeGitHubAssetKey('Water.fan.-.Free.energy.fan.device.from.water.mp4')
  );

  const matchDash = findMatchingReleaseAssetId(
    existing,
    'Water fan – Free energy fan device from water.mp4'
  );
  assert.deepEqual(matchDash, {
    id: 896261769,
    matchedName: 'Water.fan.-.Free.energy.fan.device.from.water.mp4',
  });

  const matchDiacritics = findMatchingReleaseAssetId(existing, 'Điều rất nhỏ nhưng tuyệt vời.mp4');
  assert.deepEqual(matchDiacritics, {
    id: 1001,
    matchedName: 'Di.u.r.t.nh.nh.ng.tuy.t.v.i.mp4',
  });

  assert.equal(findMatchingReleaseAssetId(existing, 'Completely-new-video.mp4'), null);
});

test('toSafeGitHubAssetFilename produces ASCII-safe name preserving extension', () => {
  assert.equal(
    toSafeGitHubAssetFilename('Điều hòa tự chế – Cách làm AC cấp đông mini.mp4'),
    'Dieu.hoa.tu.che.-.Cach.lam.AC.cap.dong.mini.mp4'
  );
});

test('buildGitHubUploadPath normalizes folders and sanitizes filenames', () => {
  assert.equal(buildGitHubUploadPath('/music/pop/', 'song.mp3'), 'music/pop/song.mp3');
  assert.equal(buildGitHubUploadPath('', 'video.mp4'), 'video.mp4');
  assert.equal(buildGitHubUploadPath('videos//2026', 'sub/clip.mp4'), 'videos/2026/sub_clip.mp4');
});

test('encodeGitHubPathSegments encodes spaces and unicode per segment', () => {
  assert.equal(
    encodeGitHubPathSegments('my folder/bài hát 1.mp3'),
    'my%20folder/b%C3%A0i%20h%C3%A1t%201.mp3'
  );
});

test('buildChunkRanges splits large payloads into bounded slices', () => {
  const ranges = buildChunkRanges(15, 6);
  assert.deepEqual(ranges, [
    { index: 0, start: 0, end: 6 },
    { index: 1, start: 6, end: 12 },
    { index: 2, start: 12, end: 15 },
  ]);
  assert.deepEqual(buildChunkRanges(0, 6), []);
});

test('live relay uses 4 MB chunks and multi-file parallel workers', () => {
  assert.equal(UPLOAD_CHUNK_SIZE, 4 * 1024 * 1024);
  assert.equal(FILE_UPLOAD_CONCURRENCY, 2);
  assert.equal(CHUNK_UPLOAD_CONCURRENCY, 3);
  const ranges = buildChunkRanges(9 * 1024 * 1024);
  assert.equal(ranges.length, 3);
  assert.equal(ranges[0].end - ranges[0].start, 4 * 1024 * 1024);
  assert.equal(ranges[2].end - ranges[2].start, 1 * 1024 * 1024);
});

test('formatTransferRate formats KB/s and MB/s cleanly', () => {
  assert.equal(formatTransferRate(0), '0 KB/s');
  assert.equal(formatTransferRate(512 * 1024), '512 KB/s');
  assert.equal(formatTransferRate(5.5 * 1024 * 1024), '5.5 MB/s');
});

test('summarizeBatchProgress computes aggregate percentage across two-stage files', () => {
  const summary = summarizeBatchProgress([
    { totalBytes: 100, serverBytes: 100, githubBytes: 100, done: true },
    { totalBytes: 100, serverBytes: 100, githubBytes: 50, done: false },
  ]);
  assert.equal(summary.completedCount, 1);
  assert.equal(summary.totalCount, 2);
  assert.equal(summary.overallPercent, 88);
  assert.equal(summary.totalBytes, 200);

  const finished = summarizeBatchProgress([
    { totalBytes: 100, serverBytes: 100, githubBytes: 100, done: true },
  ]);
  assert.equal(finished.overallPercent, 100);
});

test('buildTrackDownloadUrl proxies GitHub URLs and preserves blob URLs', () => {
  assert.equal(
    buildTrackDownloadUrl({
      name: 'local.mp4',
      url: 'blob:http://localhost:3000/abc',
    }),
    'blob:http://localhost:3000/abc'
  );

  assert.equal(
    buildTrackDownloadUrl({
      name: '670.mp4',
      url: 'https://github.com/vu141285-commits/phim/releases/download/meocuocsong/670.mp4',
      isReleaseAsset: true,
      isPrivate: false,
    }),
    '/api/github/stream?url=https%3A%2F%2Fgithub.com%2Fvu141285-commits%2Fphim%2Freleases%2Fdownload%2Fmeocuocsong%2F670.mp4&download=1&filename=670.mp4&release=1'
  );

  assert.equal(
    buildTrackDownloadUrl({
      name: 'secret.mp4',
      url: 'https://github.com/u/r/releases/download/t/secret.mp4',
      apiUrl: 'https://api.github.com/repos/u/r/releases/assets/123',
      isReleaseAsset: true,
      isPrivate: true,
    }),
    '/api/github/stream?url=https%3A%2F%2Fapi.github.com%2Frepos%2Fu%2Fr%2Freleases%2Fassets%2F123&download=1&filename=secret.mp4&release=1'
  );
});

test('createLocalMediaTracks converts supported media files and skips unsupported ones', () => {
  const result = createLocalMediaTracks([
    { name: 'mv-demo.mp4', size: 2048, objectUrl: 'blob:http://localhost:3000/1' },
    { name: 'song.mp3', size: 1024, objectUrl: 'blob:http://localhost:3000/2' },
    { name: 'notes.txt', size: 100, objectUrl: 'blob:http://localhost:3000/3' },
  ]);

  assert.equal(result.tracks.length, 2);
  assert.equal(result.tracks[0].type, 'video');
  assert.equal(result.tracks[0].ext, 'MP4');
  assert.equal(result.tracks[0].source, 'Tệp trên máy');
  assert.equal(result.tracks[1].type, 'audio');
  assert.deepEqual(result.skipped, ['notes.txt']);
});
