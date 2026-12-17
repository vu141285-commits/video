import type { MediaTrack } from '../types/media';
import { detectMediaType } from './media';

export const LOCAL_UPLOAD_ACCEPT =
  'video/*,audio/*,.mp4,.webm,.mov,.m4v,.mkv,.mp3,.wav,.flac,.m4a,.aac,.ogg';

export function buildGitHubUploadPath(folder: string, fileName: string): string {
  const cleanFolder = String(folder || '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/\/{2,}/g, '/');
  const cleanName = String(fileName || '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[/\\]/g, '_');

  if (!cleanName) return '';
  return cleanFolder ? `${cleanFolder}/${cleanName}` : cleanName;
}

export function encodeGitHubPathSegments(repoPath: string): string {
  return repoPath
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

export function normalizeGitHubAssetKey(name: string): string {
  return String(name || '')
    .trim()
    .normalize('NFC')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[^A-Za-z0-9@-]+/g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .toLowerCase();
}

export function findMatchingReleaseAssetId(
  existingAssets: Map<string, number>,
  fileName: string
): { id: number; matchedName: string } | null {
  const dotNormalizedName = fileName.replace(/\s+/g, '.');
  const direct = existingAssets.get(fileName) ?? existingAssets.get(dotNormalizedName);
  if (direct !== undefined) {
    const matchedName = existingAssets.has(fileName) ? fileName : dotNormalizedName;
    return { id: direct, matchedName };
  }

  const targetKey = normalizeGitHubAssetKey(fileName);
  if (!targetKey) return null;

  for (const [assetName, id] of existingAssets.entries()) {
    if (normalizeGitHubAssetKey(assetName) === targetKey) {
      return { id, matchedName: assetName };
    }
  }
  return null;
}

export function toSafeGitHubAssetFilename(fileName: string): string {
  const clean = String(fileName || '').trim();
  const lastDot = clean.lastIndexOf('.');
  const hasExt = lastDot > 0 && lastDot < clean.length - 1;
  const rawBase = hasExt ? clean.slice(0, lastDot) : clean;
  const rawExt = hasExt ? clean.slice(lastDot) : '';

  const safeBase = rawBase
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[^A-Za-z0-9._-]+/g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 180) || 'media-upload';

  const safeExt = rawExt.replace(/[^A-Za-z0-9.]/g, '');
  return `${safeBase}${safeExt}`;
}

export interface LocalFileDescriptor {
  name: string;
  size: number;
  objectUrl: string;
}

export const UPLOAD_CHUNK_SIZE = 4 * 1024 * 1024; // 4 MB chunks for low-latency live relay
export const CHUNK_UPLOAD_THRESHOLD = 6 * 1024 * 1024;
export const CHUNK_UPLOAD_CONCURRENCY = 3;
export const FILE_UPLOAD_CONCURRENCY = 2;
export const GITHUB_UPLOAD_CONCURRENCY = 4;

export interface ChunkRange {
  index: number;
  start: number;
  end: number;
}

export function buildChunkRanges(totalBytes: number, chunkSize = UPLOAD_CHUNK_SIZE): ChunkRange[] {
  if (!Number.isFinite(totalBytes) || totalBytes <= 0) return [];
  const safeSize = Math.max(1, Math.floor(chunkSize));
  const ranges: ChunkRange[] = [];
  let index = 0;
  for (let start = 0; start < totalBytes; start += safeSize) {
    const end = Math.min(totalBytes, start + safeSize);
    ranges.push({ index, start, end });
    index += 1;
  }
  return ranges;
}

export function formatTransferRate(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return '0 KB/s';
  if (bytesPerSec >= 1024 * 1024) {
    return `${(bytesPerSec / (1024 * 1024)).toFixed(1)} MB/s`;
  }
  return `${Math.max(1, Math.round(bytesPerSec / 1024))} KB/s`;
}

export interface BatchUploadItemState {
  totalBytes: number;
  serverBytes: number;
  githubBytes: number;
  done: boolean;
}

export function summarizeBatchProgress(items: BatchUploadItemState[]): {
  completedCount: number;
  totalCount: number;
  overallPercent: number;
  totalBytes: number;
  transferredBytes: number;
} {
  const totalCount = items.length;
  if (totalCount === 0) {
    return { completedCount: 0, totalCount: 0, overallPercent: 0, totalBytes: 0, transferredBytes: 0 };
  }
  let completedCount = 0;
  let totalBytes = 0;
  let weightedDone = 0;
  let transferredBytes = 0;

  for (const item of items) {
    const size = Math.max(1, item.totalBytes);
    totalBytes += item.totalBytes;
    if (item.done) {
      completedCount += 1;
      weightedDone += size * 2;
      transferredBytes += item.totalBytes;
    } else {
      const s = Math.min(size, Math.max(0, item.serverBytes));
      const g = Math.min(size, Math.max(0, item.githubBytes));
      weightedDone += s + g;
      transferredBytes += Math.max(s, g);
    }
  }

  const overallPercent =
    totalBytes > 0 ? Math.min(99, Math.round((weightedDone / (totalBytes * 2)) * 100)) : 0;

  return {
    completedCount,
    totalCount,
    overallPercent: completedCount === totalCount ? 100 : overallPercent,
    totalBytes,
    transferredBytes,
  };
}

export function buildTrackDownloadUrl(track: Pick<MediaTrack, 'url' | 'apiUrl' | 'isPrivate' | 'isReleaseAsset' | 'name'>): string {
  if (track.url.startsWith('blob:')) {
    return track.url;
  }
  const sourceUrl = track.isPrivate && track.apiUrl ? track.apiUrl : track.url;
  try {
    const parsed = new URL(sourceUrl);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'api.github.com' ||
        parsed.hostname === 'raw.githubusercontent.com' ||
        parsed.hostname === 'release-assets.githubusercontent.com' ||
        (parsed.hostname === 'github.com' && parsed.pathname.includes('/releases/download/')))
    ) {
      return `/api/github/stream?url=${encodeURIComponent(sourceUrl)}&download=1&filename=${encodeURIComponent(
        track.name
      )}${track.isReleaseAsset ? '&release=1' : ''}`;
    }
  } catch {
    // fallback to direct url
  }
  return track.url;
}

export function createLocalMediaTracks(files: LocalFileDescriptor[]): {
  tracks: MediaTrack[];
  skipped: string[];
} {
  const now = Date.now();
  const tracks: MediaTrack[] = [];
  const skipped: string[] = [];

  files.forEach((file, idx) => {
    const detected = detectMediaType(file.name);
    if (!detected) {
      skipped.push(file.name);
      return;
    }
    tracks.push({
      id: `local-${idx}-${now}`,
      name: file.name,
      url: file.objectUrl,
      type: detected.type,
      ext: detected.ext,
      size: file.size || 0,
      source: 'Tệp trên máy',
    });
  });

  return { tracks, skipped };
}
