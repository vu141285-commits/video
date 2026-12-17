import type { GitHubRepo, GitHubUser, MediaTrack } from '../types/media';
import { detectMediaType } from './media';
import { normalizeToken } from './savedAuth';

export function getGitHubHeaders(
  accept = 'application/vnd.github+json',
  token = '',
  scheme: 'Bearer' | 'token' = 'Bearer'
): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: accept,
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const clean = token.trim();
  if (clean) {
    headers.Authorization = `${scheme} ${clean}`;
  }
  return headers;
}

export async function verifyGitHubToken(rawToken: string): Promise<{
  token: string;
  authScheme: 'Bearer' | 'token';
  user: GitHubUser;
}> {
  const token = normalizeToken(rawToken);
  if (!token) {
    throw new Error('Vui lòng nhập GitHub Personal Access Token.');
  }

  let authScheme: 'Bearer' | 'token' = 'Bearer';
  let res = await fetch('https://api.github.com/user', {
    headers: getGitHubHeaders('application/vnd.github+json', token, 'Bearer'),
  });

  if (res.status === 401) {
    const fallbackRes = await fetch('https://api.github.com/user', {
      headers: getGitHubHeaders('application/vnd.github+json', token, 'token'),
    });
    if (fallbackRes.ok) {
      res = fallbackRes;
      authScheme = 'token';
    }
  }

  if (!res.ok) {
    if (res.status === 401) {
      const err = new Error(
        'HTTP 401: Token không đúng, đã hết hạn hoặc bị thu hồi. Vui lòng tạo token mới trên GitHub.'
      ) as Error & { status?: number };
      err.status = 401;
      throw err;
    }
    if (res.status === 403) {
      const err = new Error(
        'HTTP 403: Vượt giới hạn gọi API (Rate Limit) hoặc token thiếu quyền truy cập.'
      ) as Error & { status?: number };
      err.status = 403;
      throw err;
    }
    throw new Error(`HTTP ${res.status}: Không thể xác thực với GitHub API.`);
  }

  const user = (await res.json()) as GitHubUser;
  return { token, authScheme, user };
}

export async function fetchUserReposApi(
  token: string,
  authScheme: 'Bearer' | 'token'
): Promise<GitHubRepo[]> {
  const res = await fetch(
    'https://api.github.com/user/repos?visibility=all&affiliation=owner,collaborator,organization_member&per_page=100&sort=updated',
    {
      headers: getGitHubHeaders('application/vnd.github+json', token, authScheme),
    }
  );
  if (!res.ok) {
    throw new Error('Không thể tải danh sách Repo từ GitHub.');
  }
  return (await res.json()) as GitHubRepo[];
}

export async function scanGitHubRepoMedia(params: {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  recursive: boolean;
  token: string;
  authScheme: 'Bearer' | 'token';
}): Promise<{ items: MediaTrack[]; branch: string; isPrivate: boolean }> {
  const { owner, repo, path, recursive, token, authScheme } = params;
  let branch = params.branch || 'main';
  const cleanPath = path.trim().replace(/^\/+|\/+$/g, '');

  let isPrivate = false;
  const metaRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
    headers: getGitHubHeaders('application/vnd.github+json', token, authScheme),
  });
  if (metaRes.status === 404 && !token) {
    const err = new Error(
      `Repo "${owner}/${repo}" có thể là Private (Riêng tư). Vui lòng đăng nhập bằng GitHub Token (PAT) có quyền truy cập repo này.`
    ) as Error & { requiresAuth?: boolean };
    err.requiresAuth = true;
    throw err;
  }
  if (metaRes.ok) {
    const meta = (await metaRes.json()) as { private?: boolean; default_branch?: string };
    isPrivate = Boolean(meta.private);
    if (!params.branch) {
      branch = meta.default_branch || 'main';
    }
  }

  let mediaItems: MediaTrack[] = [];

  if (recursive) {
    const treeUrl = `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(
      branch
    )}?recursive=1`;
    const res = await fetch(treeUrl, {
      headers: getGitHubHeaders('application/vnd.github+json', token, authScheme),
    });
    if (res.status === 403) {
      throw new Error(
        'Đã chạm giới hạn GitHub API (Rate Limit). Hãy đăng nhập GitHub để tăng lên 5000 req/giờ.'
      );
    }
    if (res.status === 404) {
      throw new Error('Không tìm thấy Repo hoặc nhánh này trên GitHub.');
    }
    if (res.ok) {
      const treeData = (await res.json()) as {
        tree?: Array<{ type: string; path: string; sha?: string; size?: number }>;
      };
      const prefix = cleanPath ? `${cleanPath}/` : '';
      mediaItems = (treeData.tree || [])
        .filter((node) => node.type === 'blob' && (!prefix || node.path.startsWith(prefix)))
        .map((node): MediaTrack | null => {
          const fileName = node.path.split('/').pop() || node.path;
          const detected = detectMediaType(fileName);
          if (!detected) return null;
          return {
            id: `gh-${node.sha || node.path}`,
            name: fileName,
            url: `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${node.path}`,
            apiUrl: `https://api.github.com/repos/${owner}/${repo}/contents/${node.path}?ref=${encodeURIComponent(
              branch
            )}`,
            isPrivate,
            type: detected.type,
            ext: detected.ext,
            size: node.size || 0,
            source: `${owner}/${repo}${isPrivate ? ' (Private)' : ''}`,
          };
        })
        .filter((x): x is MediaTrack => x !== null);
    }
  } else {
    const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${cleanPath}?ref=${encodeURIComponent(
      branch
    )}`;
    const res = await fetch(apiUrl, {
      headers: getGitHubHeaders('application/vnd.github+json', token, authScheme),
    });
    if (res.status === 403) {
      throw new Error(
        'Đã chạm giới hạn GitHub API (Rate Limit). Hãy đăng nhập GitHub để tăng lên 5000 req/giờ.'
      );
    }
    if (res.status === 404) {
      throw new Error('Không tìm thấy Repo, nhánh hoặc thư mục này trên GitHub.');
    }
    if (res.ok) {
      const data = await res.json();
      const items = (Array.isArray(data) ? data : [data]) as Array<{
        type: string;
        name: string;
        path: string;
        sha?: string;
        size?: number;
        download_url?: string;
      }>;
      mediaItems = items
        .filter((item) => item.type === 'file')
        .map((item): MediaTrack | null => {
          const detected = detectMediaType(item.name);
          if (!detected) return null;
          return {
            id: `gh-${item.sha || item.path}`,
            name: item.name,
            url:
              item.download_url ||
              `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${item.path}`,
            apiUrl: `https://api.github.com/repos/${owner}/${repo}/contents/${item.path}?ref=${encodeURIComponent(
              branch
            )}`,
            isPrivate,
            type: detected.type,
            ext: detected.ext,
            size: item.size || 0,
            source: `${owner}/${repo}${isPrivate ? ' (Private)' : ''}`,
          };
        })
        .filter((x): x is MediaTrack => x !== null);
    }
  }

  // Scan GitHub Releases assets
  try {
    const relRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/releases?per_page=30`, {
      headers: getGitHubHeaders('application/vnd.github+json', token, authScheme),
    });
    if (relRes.ok) {
      const releases = (await relRes.json()) as Array<{
        tag_name?: string;
        name?: string;
        assets?: Array<{
          id: number;
          name: string;
          browser_download_url: string;
          url: string;
          size?: number;
        }>;
      }>;
      for (const release of releases) {
        const tag = release.tag_name || release.name || 'release';
        for (const asset of release.assets || []) {
          const detected = detectMediaType(asset.name);
          if (!detected) continue;
          mediaItems.push({
            id: `rel-${asset.id}`,
            name: asset.name,
            url: asset.browser_download_url,
            apiUrl: asset.url,
            isReleaseAsset: true,
            isPrivate,
            type: detected.type,
            ext: detected.ext,
            size: asset.size || 0,
            source: `${owner}/${repo} · Release ${tag}${isPrivate ? ' (Private)' : ''}`,
          });
        }
      }
    }
  } catch {
    // Ignore release scan failures
  }

  return { items: mediaItems, branch, isPrivate };
}
