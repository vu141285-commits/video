import type { EqPreset, MediaTrack, MediaType } from '../types/media';

export const VIDEO_EXTS = ['mp4', 'webm', 'mov', 'm4v', 'mkv'] as const;
export const AUDIO_EXTS = ['mp3', 'wav', 'flac', 'm4a', 'aac', 'ogg'] as const;

export function detectMediaType(nameOrUrl: string): { type: MediaType; ext: string } | null {
  const clean = String(nameOrUrl || '').split('?')[0].split('#')[0];
  const parts = clean.split('.');
  if (parts.length < 2) return null;
  const ext = (parts.pop() || '').toLowerCase();
  if ((VIDEO_EXTS as readonly string[]).includes(ext)) {
    return { type: 'video', ext: ext.toUpperCase() };
  }
  if ((AUDIO_EXTS as readonly string[]).includes(ext)) {
    return { type: 'audio', ext: ext.toUpperCase() };
  }
  return null;
}

export function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Không rõ dung lượng';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export interface ParsedGitHubInput {
  owner: string;
  repo: string;
  releaseTag?: string;
  branch?: string;
  path?: string;
}

export function normalizeReleaseTag(rawTag: string): string {
  return String(rawTag || '')
    .trim()
    .replace(/^releases\/tag\//i, '')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\s+/g, '-');
}

export function parseGitHubInput(rawInput: string): ParsedGitHubInput | null {
  const trimmed = String(rawInput || '').trim().replace(/\/+$/, '');
  const releaseMatch = trimmed.match(/github\.com\/([^/]+)\/([^/]+)\/releases\/tag\/([^?#]+)/i);
  if (releaseMatch) {
    let tag = releaseMatch[3];
    try {
      tag = decodeURIComponent(tag);
    } catch {
      // keep raw
    }
    return {
      owner: releaseMatch[1],
      repo: releaseMatch[2].replace(/\.git$/i, ''),
      releaseTag: normalizeReleaseTag(tag),
    };
  }

  const treeMatch = trimmed.match(/github\.com\/([^/]+)\/([^/]+)\/tree\/([^/]+)(?:\/(.*))?$/i);
  if (treeMatch) {
    return {
      owner: treeMatch[1],
      repo: treeMatch[2].replace(/\.git$/i, ''),
      branch: treeMatch[3],
      path: treeMatch[4] ? treeMatch[4].replace(/^\/+|\/+$/g, '') : '',
    };
  }

  const urlMatch = trimmed.match(/github\.com\/([^/]+)\/([^/]+)/i);
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2].replace(/\.git$/i, '') };
  }
  const shortMatch = trimmed.match(/^([^/]+)\/([^/]+)$/);
  if (shortMatch) {
    return { owner: shortMatch[1], repo: shortMatch[2].replace(/\.git$/i, '') };
  }
  return null;
}

export function getEqualizerPresetGains(preset: EqPreset): [number, number, number] {
  const presets: Record<EqPreset, [number, number, number]> = {
    flat: [0, 0, 0],
    bass: [8, 1, -1],
    vocal: [-2, 6, 3],
    rock: [6, -1, 6],
    pop: [3, 4, 2],
  };
  return presets[preset] ?? [0, 0, 0];
}

export function parseJsonPlaylist(rawJson: string, sourceLabel: string): MediaTrack[] {
  const parsed = JSON.parse(rawJson);
  if (!Array.isArray(parsed)) {
    throw new Error('JSON phải là một mảng danh sách.');
  }
  const now = Date.now();
  const imported: MediaTrack[] = parsed
    .filter((item) => item && typeof item.url === 'string' && item.url.trim().length > 0)
    .map((item, idx) => {
      const detected = detectMediaType(item.url || item.name || '') || { type: 'video' as const, ext: 'MEDIA' };
      const type: MediaType = item.type === 'audio' || item.type === 'video' ? item.type : detected.type;
      return {
        id: `json-${idx}-${now}`,
        name: String(item.name || `Bài ${idx + 1}`),
        url: String(item.url).trim(),
        type,
        ext: detected.ext,
        size: typeof item.size === 'number' ? item.size : 0,
        source: sourceLabel,
      };
    });

  if (imported.length === 0) {
    throw new Error('Không có URL hợp lệ trong tệp JSON.');
  }
  return imported;
}

export function parseRawUrls(rawText: string): MediaTrack[] {
  const lines = String(rawText || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const now = Date.now();
  return lines.map((url, idx) => {
    const tail = url.split('/').pop()?.split('?')[0] || '';
    let decodedName = `Track ${idx + 1}`;
    try {
      decodedName = decodeURIComponent(tail) || decodedName;
    } catch {
      decodedName = tail || decodedName;
    }
    const detected = detectMediaType(url) || { type: 'video' as const, ext: 'LINK' };
    return {
      id: `raw-${idx}-${now}`,
      name: decodedName,
      url,
      type: detected.type,
      ext: detected.ext,
      size: 0,
      source: 'Danh sách thủ công',
    };
  });
}

export function extractRepoSlugFromSource(source: string): string | null {
  const match = String(source || '').match(/^([^/\s]+\/[^/\s]+)/);
  return match ? match[1] : null;
}
