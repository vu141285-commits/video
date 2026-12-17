import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { PassThrough, Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import {
  decryptSessionPayload,
  encryptSessionPayload,
  isAllowedGitHubStreamUrl,
  parseCookieHeader,
  resolveSessionKey,
  type SessionPayload,
} from './src/utils/sessionCrypto.ts';
import { detectMediaType, normalizeReleaseTag } from './src/utils/media.ts';
import {
  buildGitHubUploadPath,
  encodeGitHubPathSegments,
  findMatchingReleaseAssetId,
  toSafeGitHubAssetFilename,
  UPLOAD_CHUNK_SIZE,
} from './src/utils/upload.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SESSION_COOKIE_NAME = 'gitstream_session';
const SESSION_KEY = resolveSessionKey();

function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || proto === 'https';
}

function buildCookieString(name: string, value: string, maxAgeSec: number, https: boolean): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
  ];
  if (https) {
    parts.push('SameSite=None', 'Secure');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

function readSessionFromRequest(req: Request): SessionPayload | null {
  const cookies = parseCookieHeader(req.headers.cookie);
  const raw = cookies[SESSION_COOKIE_NAME];
  if (!raw) return null;
  return decryptSessionPayload(raw, SESSION_KEY);
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '128kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/auth/session', (req: Request, res: Response) => {
    const session = readSessionFromRequest(req);
    if (!session) {
      res.json({ authenticated: false });
      return;
    }
    res.json({
      authenticated: true,
      token: session.token,
      authScheme: session.authScheme,
      user: session.user,
      autoLogin: session.autoLogin,
      savedAt: session.savedAt,
    });
  });

  app.post('/api/auth/session', (req: Request, res: Response) => {
    const body = req.body as Partial<SessionPayload> & { remember?: boolean };
    const https = isHttpsRequest(req);

    if (body.remember === false) {
      res.setHeader('Set-Cookie', buildCookieString(SESSION_COOKIE_NAME, '', 0, https));
      res.json({ ok: true, persisted: false });
      return;
    }

    if (
      typeof body.token !== 'string' ||
      !body.token.trim() ||
      !body.user ||
      typeof body.user.login !== 'string' ||
      !body.user.login.trim()
    ) {
      res.status(400).json({ error: 'Thiếu thông tin phiên đăng nhập hợp lệ.' });
      return;
    }

    const payload: SessionPayload = {
      token: body.token.trim(),
      authScheme: body.authScheme === 'token' ? 'token' : 'Bearer',
      user: {
        login: body.user.login.trim(),
        name: typeof body.user.name === 'string' ? body.user.name : null,
        avatarUrl: typeof body.user.avatarUrl === 'string' ? body.user.avatarUrl : '',
      },
      autoLogin: body.autoLogin !== false,
      savedAt: typeof body.savedAt === 'number' ? body.savedAt : Date.now(),
    };

    const encrypted = encryptSessionPayload(payload, SESSION_KEY);
    // 30 days persistent cookie
    res.setHeader('Set-Cookie', buildCookieString(SESSION_COOKIE_NAME, encrypted, 2592000, https));
    res.json({ ok: true, persisted: true });
  });

  app.delete('/api/auth/session', (req: Request, res: Response) => {
    const https = isHttpsRequest(req);
    res.setHeader('Set-Cookie', buildCookieString(SESSION_COOKIE_NAME, '', 0, https));
    res.json({ ok: true });
  });

  app.get('/api/github/stream', async (req: Request, res: Response) => {
    const targetUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const isReleaseAsset = req.query.release === '1';
    const isDownload = req.query.download === '1';
    const requestedFilename =
      typeof req.query.filename === 'string' ? req.query.filename.trim() : '';

    if (!isAllowedGitHubStreamUrl(targetUrl)) {
      res.status(400).json({ error: 'URL GitHub không hợp lệ.' });
      return;
    }

    const session = readSessionFromRequest(req);
    const parsedTarget = new URL(targetUrl);
    const allowAuthHeader =
      parsedTarget.hostname === 'api.github.com' ||
      parsedTarget.hostname === 'raw.githubusercontent.com';

    const headers: Record<string, string> = {
      'User-Agent': 'GitStream-MV-Player',
      'X-GitHub-Api-Version': '2022-11-28',
      Accept: isReleaseAsset ? 'application/octet-stream' : 'application/vnd.github.raw',
    };

    if (allowAuthHeader && session?.token) {
      headers.Authorization = `${session.authScheme} ${session.token}`;
    }

    if (typeof req.headers.range === 'string') {
      headers.Range = req.headers.range;
    }

    try {
      let upstream = await fetch(targetUrl, {
        headers,
        redirect: 'manual',
      });

      // Follow GitHub's signed CDN redirect without forwarding the Authorization header
      if (upstream.status >= 300 && upstream.status < 400) {
        const location = upstream.headers.get('location');
        if (!location) {
          res.status(502).json({ error: 'Không nhận được URL chuyển hướng từ GitHub.' });
          return;
        }
        const cdnHeaders: Record<string, string> = {
          'User-Agent': 'GitStream-MV-Player',
        };
        if (typeof req.headers.range === 'string') {
          cdnHeaders.Range = req.headers.range;
        }
        upstream = await fetch(location, {
          headers: cdnHeaders,
          redirect: 'follow',
        });
      }

      if (!upstream.ok && upstream.status !== 206) {
        res.status(upstream.status).json({ error: `GitHub trả về mã lỗi ${upstream.status}` });
        return;
      }

      const forwardHeaders = [
        'content-type',
        'content-length',
        'content-range',
        'accept-ranges',
        'cache-control',
      ];
      for (const h of forwardHeaders) {
        const val = upstream.headers.get(h);
        if (val) res.setHeader(h, val);
      }

      if (isDownload) {
        const fallbackName =
          parsedTarget.pathname.split('/').filter(Boolean).pop() || 'media-file';
        const safeName = (requestedFilename || fallbackName).replace(/[/\\"\r\n]/g, '_');
        const asciiName = safeName.replace(/[^\x20-\x7E]/g, '_') || 'media-file';
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`
        );
      }

      res.status(upstream.status);
      if (upstream.body) {
        const nodeStream = Readable.fromWeb(
          upstream.body as unknown as Parameters<typeof Readable.fromWeb>[0]
        );
        nodeStream.on('error', () => {
          if (!res.headersSent) res.status(500).end();
          else res.end();
        });
        nodeStream.pipe(res);
      } else {
        res.end();
      }
    } catch {
      if (!res.headersSent) {
        res.status(502).json({ error: 'Không thể kết nối tới luồng media GitHub.' });
      }
    }
  });

  interface PreparedReleaseContext {
    id: string;
    owner: string;
    repo: string;
    isPrivate: boolean;
    defaultBranch: string;
    releaseTag: string;
    releaseId?: number;
    existingAssets: Map<string, number>;
    createdAt: number;
  }

  interface ChunkUploadSession {
    id: string;
    filePath: string;
    owner: string;
    repo: string;
    branch: string;
    folder: string;
    fileName: string;
    releaseTag: string;
    mode: string;
    prepareId?: string;
    token: string;
    authScheme: 'Bearer' | 'token';
    bytesReceived: number;
    writtenOffsets: Set<number>;
    createdAt: number;
    status: 'receiving' | 'processing' | 'done' | 'error' | 'cancelled';
    stage?: string;
    githubBytesSent?: number;
    totalBytes?: number;
    totalChunks?: number;
    liveStreamActive?: boolean;
    passThrough?: PassThrough;
    pendingStreamChunks?: Map<number, Buffer>;
    nextStreamIndex?: number;
    isFlushingStream?: boolean;
    liveUploadPromise?: Promise<{ status: number; text: string }>;
    resultTrack?: Record<string, unknown>;
    error?: string;
    abortController?: AbortController;
  }

  const preparedUploads = new Map<string, PreparedReleaseContext>();
  const chunkSessions = new Map<string, ChunkUploadSession>();
  const githubUploadAgent = new https.Agent({ keepAlive: true, maxSockets: 24 });

  // Clean up any orphaned temp files from previous runs
  try {
    for (const name of fs.readdirSync(os.tmpdir())) {
      if (name.startsWith('gitstream-upload-') && name.endsWith('.bin')) {
        fs.unlinkSync(path.join(os.tmpdir(), name));
      }
    }
  } catch {
    // ignore cleanup errors
  }

  const cleanupChunkSession = async (id: string) => {
    const entry = chunkSessions.get(id);
    if (!entry) return;
    chunkSessions.delete(id);
    entry.pendingStreamChunks?.clear();
    if (entry.passThrough && !entry.passThrough.destroyed) {
      entry.passThrough.destroy();
    }
    await fs.promises.unlink(entry.filePath).catch(() => {});
  };

  const cleanupStaleChunkSessions = () => {
    const now = Date.now();
    for (const [id, entry] of chunkSessions.entries()) {
      if (now - entry.createdAt > 30 * 60 * 1000) {
        void cleanupChunkSession(id);
      }
    }
    for (const [id, prep] of preparedUploads.entries()) {
      if (now - prep.createdAt > 30 * 60 * 1000) {
        preparedUploads.delete(id);
      }
    }
  };

  const decodeHeader = (val: string | string[] | undefined) => {
    const raw = typeof val === 'string' ? val : '';
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  };

  const resolveUploadAuth = (req: Request) => {
    const session = readSessionFromRequest(req);
    const headerToken =
      typeof req.headers['x-github-token'] === 'string'
        ? req.headers['x-github-token'].trim()
        : '';
    const token = headerToken || session?.token || '';
    const authScheme: 'Bearer' | 'token' = headerToken
      ? req.headers['x-github-scheme'] === 'token'
        ? 'token'
        : 'Bearer'
      : session?.authScheme || 'Bearer';
    return { token, authScheme };
  };

  const formatGitHubUploadError = (status: number, rawBody: string, actionLabel: string): string => {
    let ghMessage = '';
    let ghDetails = '';
    try {
      const parsed = JSON.parse(rawBody) as {
        message?: string;
        errors?: Array<{ code?: string; field?: string; message?: string }>;
      };
      ghMessage = parsed.message || '';
      if (Array.isArray(parsed.errors) && parsed.errors.length > 0) {
        ghDetails = parsed.errors
          .map((e) => [e.field, e.code, e.message].filter(Boolean).join(': '))
          .filter(Boolean)
          .join(', ');
      }
    } catch {
      ghMessage = rawBody.slice(0, 180);
    }

    if (status === 401) {
      return 'Token GitHub không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.';
    }
    if (status === 403) {
      return `Token thiếu quyền ghi vào kho lưu trữ (${ghMessage || 'HTTP 403'}). Hãy dùng Classic token có quyền "repo" hoặc Fine-grained token có quyền "Contents: Read and write".`;
    }
    if (status === 404) {
      return `Không tìm thấy kho lưu trữ hoặc thiếu quyền truy cập (${ghMessage || 'HTTP 404'}).`;
    }
    if (status === 422 && ghDetails.includes('already_exists')) {
      return `Tệp trùng tên trên Release và chưa thể ghi đè (${ghDetails}). Hãy thử tải lại Tag hoặc xóa tệp cũ trên GitHub.`;
    }
    const detailText = ghDetails ? `${ghMessage ? `${ghMessage} - ` : ''}${ghDetails}` : ghMessage;
    return `${actionLabel} (Mã ${status})${detailText ? `: ${detailText}` : ''}`;
  };

  const uploadFileStreamToGitHub = (params: {
    uploadUrl: string;
    headers: Record<string, string>;
    filePath: string;
    fileSize: number;
    onProgress?: (bytesSent: number) => void;
    signal?: AbortSignal;
  }): Promise<{ status: number; text: string }> => {
    return new Promise((resolve, reject) => {
      const parsed = new URL(params.uploadUrl);
      let bytesSent = 0;
      let settled = false;

      const finish = (err?: Error, result?: { status: number; text: string }) => {
        if (settled) return;
        settled = true;
        if (params.signal) {
          params.signal.removeEventListener('abort', onAbort);
        }
        if (err) reject(err);
        else resolve(result!);
      };

      const req = https.request(
        {
          protocol: parsed.protocol,
          hostname: parsed.hostname,
          port: parsed.port || 443,
          path: `${parsed.pathname}${parsed.search}`,
          method: 'POST',
          agent: githubUploadAgent,
          headers: {
            ...params.headers,
            'Content-Type': 'application/octet-stream',
            'Content-Length': String(params.fileSize),
          },
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (d: Buffer) => chunks.push(d));
          res.on('end', () => {
            finish(undefined, {
              status: res.statusCode || 502,
              text: Buffer.concat(chunks).toString('utf8'),
            });
          });
          res.on('error', (err) => finish(err));
        }
      );

      req.setTimeout(10 * 60 * 1000, () => {
        req.destroy(new Error('Quá thời gian truyền dữ liệu lên GitHub.'));
      });
      req.on('error', (err) => finish(err));

      const readStream = fs.createReadStream(params.filePath, { highWaterMark: 1024 * 1024 });
      readStream.on('data', (chunk: string | Buffer) => {
        bytesSent += typeof chunk === 'string' ? Buffer.byteLength(chunk) : chunk.length;
        params.onProgress?.(bytesSent);
      });
      readStream.on('error', (err) => {
        req.destroy(err);
        finish(err);
      });

      const onAbort = () => {
        readStream.destroy();
        req.destroy(new Error('Đã hủy tải lên.'));
      };
      if (params.signal) {
        if (params.signal.aborted) {
          onAbort();
          return;
        }
        params.signal.addEventListener('abort', onAbort);
      }

      readStream.pipe(req);
    });
  };

  const uploadReadableStreamToGitHub = (params: {
    uploadUrl: string;
    headers: Record<string, string>;
    stream: Readable;
    fileSize: number;
    signal?: AbortSignal;
  }): Promise<{ status: number; text: string }> => {
    return new Promise((resolve, reject) => {
      const parsed = new URL(params.uploadUrl);
      let settled = false;

      const finish = (err?: Error, result?: { status: number; text: string }) => {
        if (settled) return;
        settled = true;
        if (params.signal) {
          params.signal.removeEventListener('abort', onAbort);
        }
        if (err) reject(err);
        else resolve(result!);
      };

      const req = https.request(
        {
          protocol: parsed.protocol,
          hostname: parsed.hostname,
          port: parsed.port || 443,
          path: `${parsed.pathname}${parsed.search}`,
          method: 'POST',
          agent: githubUploadAgent,
          headers: {
            ...params.headers,
            'Content-Type': 'application/octet-stream',
            'Content-Length': String(params.fileSize),
          },
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (d: Buffer) => chunks.push(d));
          res.on('end', () => {
            finish(undefined, {
              status: res.statusCode || 502,
              text: Buffer.concat(chunks).toString('utf8'),
            });
          });
          res.on('error', (err) => finish(err));
        }
      );

      req.setTimeout(10 * 60 * 1000, () => {
        req.destroy(new Error('Quá thời gian truyền dữ liệu lên GitHub.'));
      });
      req.on('error', (err) => finish(err));
      params.stream.on('error', (err) => {
        req.destroy(err);
        finish(err);
      });

      const onAbort = () => {
        params.stream.destroy();
        req.destroy(new Error('Đã hủy tải lên.'));
      };
      if (params.signal) {
        if (params.signal.aborted) {
          onAbort();
          return;
        }
        params.signal.addEventListener('abort', onAbort);
      }

      params.stream.pipe(req);
    });
  };

  const flushSessionStream = async (session: ChunkUploadSession) => {
    if (!session.passThrough || !session.pendingStreamChunks || session.isFlushingStream) {
      return;
    }
    session.isFlushingStream = true;
    try {
      while (session.status !== 'cancelled' && !session.passThrough.destroyed) {
        const idx = session.nextStreamIndex ?? 0;
        const buf = session.pendingStreamChunks.get(idx);
        if (!buf) break;
        session.pendingStreamChunks.delete(idx);
        session.nextStreamIndex = idx + 1;
        session.githubBytesSent = (session.githubBytesSent || 0) + buf.length;
        const ok = session.passThrough.write(buf);
        if (!ok && !session.passThrough.destroyed) {
          await Promise.race([
            once(session.passThrough, 'drain'),
            once(session.passThrough, 'close'),
          ]).catch(() => {});
        }
      }
      if (
        session.totalChunks &&
        (session.nextStreamIndex ?? 0) >= session.totalChunks &&
        !session.passThrough.writableEnded &&
        !session.passThrough.destroyed
      ) {
        session.passThrough.end();
      }
    } finally {
      session.isFlushingStream = false;
      if (
        session.pendingStreamChunks &&
        session.pendingStreamChunks.has(session.nextStreamIndex ?? 0) &&
        session.status !== 'cancelled' &&
        session.passThrough &&
        !session.passThrough.destroyed
      ) {
        void flushSessionStream(session);
      }
    }
  };

  const resolveBatchUploadContext = async (params: {
    token: string;
    authScheme: 'Bearer' | 'token';
    owner: string;
    repo: string;
    branch: string;
    releaseTag: string;
    needRelease: boolean;
  }): Promise<{ status: number; context?: PreparedReleaseContext; error?: string }> => {
    const ghHeaders = {
      Authorization: `${params.authScheme} ${params.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'GitStream-MV-Player',
    };

    const metaRes = await fetch(`https://api.github.com/repos/${params.owner}/${params.repo}`, {
      headers: ghHeaders,
    });
    if (!metaRes.ok) {
      const errBody = await metaRes.text().catch(() => '');
      return {
        status: metaRes.status,
        error: formatGitHubUploadError(
          metaRes.status,
          errBody,
          `Không thể truy cập kho lưu trữ ${params.owner}/${params.repo}`
        ),
      };
    }

    const meta = (await metaRes.json()) as {
      private?: boolean;
      default_branch?: string;
      permissions?: { push?: boolean };
    };
    if (meta.permissions && meta.permissions.push === false) {
      return {
        status: 403,
        error: `Tài khoản hiện tại không có quyền ghi vào ${params.owner}/${params.repo}. Hãy chọn kho lưu trữ thuộc quyền sở hữu của bạn.`,
      };
    }

    const isPrivate = Boolean(meta.private);
    const defaultBranch = meta.default_branch || params.branch || 'main';
    const existingAssets = new Map<string, number>();
    let releaseId: number | undefined;

    if (params.needRelease) {
      const tag = params.releaseTag;
      let releaseRes = await fetch(
        `https://api.github.com/repos/${params.owner}/${params.repo}/releases/tags/${encodeURIComponent(tag)}`,
        { headers: ghHeaders }
      );

      if (releaseRes.status === 404) {
        const createBody: Record<string, string> = {
          tag_name: tag,
          name: tag,
          body: 'Tệp media được tải lên từ GitStream MV.',
        };
        if (meta.default_branch || params.branch) {
          createBody.target_commitish = meta.default_branch || params.branch;
        }
        releaseRes = await fetch(`https://api.github.com/repos/${params.owner}/${params.repo}/releases`, {
          method: 'POST',
          headers: { ...ghHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify(createBody),
        });

        if (releaseRes.status === 422 && createBody.target_commitish) {
          delete createBody.target_commitish;
          releaseRes = await fetch(`https://api.github.com/repos/${params.owner}/${params.repo}/releases`, {
            method: 'POST',
            headers: { ...ghHeaders, 'Content-Type': 'application/json' },
            body: JSON.stringify(createBody),
          });
        }
      }

      if (!releaseRes.ok) {
        const errBody = await releaseRes.text().catch(() => '');
        return {
          status: releaseRes.status,
          error: formatGitHubUploadError(
            releaseRes.status,
            errBody,
            `Không thể tạo hoặc mở GitHub Release tag "${tag}"`
          ),
        };
      }

      const releaseData = (await releaseRes.json()) as {
        id: number;
        assets?: Array<{ id: number; name: string }>;
      };
      releaseId = releaseData.id;

      let allAssets = releaseData.assets || [];
      if (allAssets.length >= 30) {
        const collected: Array<{ id: number; name: string }> = [];
        for (let page = 1; page <= 10; page++) {
          const listRes = await fetch(
            `https://api.github.com/repos/${params.owner}/${params.repo}/releases/${releaseData.id}/assets?per_page=100&page=${page}`,
            { headers: ghHeaders }
          );
          if (!listRes.ok) break;
          const batch = (await listRes.json()) as Array<{ id: number; name: string }>;
          collected.push(...batch);
          if (batch.length < 100) break;
        }
        if (collected.length > 0) allAssets = collected;
      }

      for (const a of allAssets) {
        existingAssets.set(a.name, a.id);
      }
    }

    const context: PreparedReleaseContext = {
      id: crypto.randomUUID(),
      owner: params.owner,
      repo: params.repo,
      isPrivate,
      defaultBranch,
      releaseTag: params.releaseTag,
      releaseId,
      existingAssets,
      createdAt: Date.now(),
    };
    return { status: 200, context };
  };

  const performGitHubUpload = async (params: {
    token: string;
    authScheme: 'Bearer' | 'token';
    owner: string;
    repo: string;
    branch: string;
    folder: string;
    fileName: string;
    releaseTag: string;
    requestedMode: string;
    preparedContext?: PreparedReleaseContext;
    filePath?: string;
    buffer?: Buffer;
    fileSize: number;
    onProgress?: (stage: string, bytesSent?: number) => void;
    signal?: AbortSignal;
  }): Promise<{ status: number; body: Record<string, unknown> }> => {
    const {
      token,
      authScheme,
      owner,
      repo,
      branch,
      folder,
      fileName,
      releaseTag,
      requestedMode,
      filePath,
      buffer,
      fileSize,
    } = params;

    const detected = detectMediaType(fileName);
    if (!detected) {
      return {
        status: 400,
        body: { error: `Định dạng tệp "${fileName}" không được hỗ trợ.` },
      };
    }

    const ghHeaders = {
      Authorization: `${authScheme} ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'GitStream-MV-Player',
    };

    const prep =
      params.preparedContext &&
      params.preparedContext.owner === owner &&
      params.preparedContext.repo === repo
        ? params.preparedContext
        : undefined;

    let isPrivate = false;
    let defaultBranch = branch || 'main';

    if (prep) {
      isPrivate = prep.isPrivate;
      defaultBranch = prep.defaultBranch || branch || 'main';
    } else {
      const metaRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
        headers: ghHeaders,
      });
      if (!metaRes.ok) {
        const errBody = await metaRes.text().catch(() => '');
        return {
          status: metaRes.status,
          body: {
            error: formatGitHubUploadError(
              metaRes.status,
              errBody,
              `Không thể truy cập kho lưu trữ ${owner}/${repo}`
            ),
          },
        };
      }

      const meta = (await metaRes.json()) as {
        private?: boolean;
        default_branch?: string;
        permissions?: { push?: boolean };
      };
      isPrivate = Boolean(meta.private);
      defaultBranch = meta.default_branch || 'main';

      if (meta.permissions && meta.permissions.push === false) {
        return {
          status: 403,
          body: {
            error: `Tài khoản hiện tại không có quyền ghi vào ${owner}/${repo}. Hãy chọn kho lưu trữ thuộc quyền sở hữu của bạn.`,
          },
        };
      }
    }

    const effectiveBranch = branch || defaultBranch || 'main';

    // GitHub Contents API limits to ~25MB; larger files go to Release Assets
    const useRelease =
      requestedMode === 'release' ||
      (requestedMode === 'auto' && fileSize > 25 * 1024 * 1024);

    if (!useRelease && fileSize > 25 * 1024 * 1024) {
      return {
        status: 413,
        body: {
          error:
            'Tệp vượt quá 25 MB không thể dùng Contents API. Hãy chuyển "Phương thức lưu GitHub" sang "GitHub Release Asset".',
        },
      };
    }

    if (useRelease) {
      const tag = releaseTag;
      let releaseId: number | undefined =
        prep?.releaseTag === tag ? prep.releaseId : undefined;
      let assetMap: Map<string, number> | undefined =
        releaseId !== undefined && prep ? prep.existingAssets : undefined;

      const fetchReleaseAssetMap = async (targetReleaseId: number): Promise<Map<string, number>> => {
        const collected = new Map<string, number>();
        for (let page = 1; page <= 10; page++) {
          const listRes = await fetch(
            `https://api.github.com/repos/${owner}/${repo}/releases/${targetReleaseId}/assets?per_page=100&page=${page}`,
            { headers: ghHeaders }
          );
          if (!listRes.ok) break;
          const batch = (await listRes.json()) as Array<{ id: number; name: string }>;
          for (const item of batch) {
            collected.set(item.name, item.id);
          }
          if (batch.length < 100) break;
        }
        return collected;
      };

      if (releaseId === undefined || !assetMap) {
        let releaseRes = await fetch(
          `https://api.github.com/repos/${owner}/${repo}/releases/tags/${encodeURIComponent(tag)}`,
          { headers: ghHeaders }
        );

        if (releaseRes.status === 404) {
          const createBody: Record<string, string> = {
            tag_name: tag,
            name: tag,
            body: 'Tệp media được tải lên từ GitStream MV.',
          };
          if (defaultBranch || branch) {
            createBody.target_commitish = defaultBranch || branch;
          }
          releaseRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/releases`, {
            method: 'POST',
            headers: { ...ghHeaders, 'Content-Type': 'application/json' },
            body: JSON.stringify(createBody),
          });

          if (releaseRes.status === 422 && createBody.target_commitish) {
            delete createBody.target_commitish;
            releaseRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/releases`, {
              method: 'POST',
              headers: { ...ghHeaders, 'Content-Type': 'application/json' },
              body: JSON.stringify(createBody),
            });
          }
        }

        if (!releaseRes.ok) {
          const errBody = await releaseRes.text().catch(() => '');
          return {
            status: releaseRes.status,
            body: {
              error: formatGitHubUploadError(
                releaseRes.status,
                errBody,
                `Không thể tạo hoặc mở GitHub Release tag "${tag}"`
              ),
            },
          };
        }

        const releaseData = (await releaseRes.json()) as {
          id: number;
          assets?: Array<{ id: number; name: string }>;
        };
        releaseId = releaseData.id;

        const inlineAssets = releaseData.assets || [];
        if (inlineAssets.length >= 25) {
          assetMap = await fetchReleaseAssetMap(releaseId);
        } else {
          assetMap = new Map<string, number>();
          for (const a of inlineAssets) {
            assetMap.set(a.name, a.id);
          }
        }
      }

      const deleteMatchingAssetIfExists = async (
        map: Map<string, number>,
        candidateName: string
      ): Promise<boolean> => {
        const matched = findMatchingReleaseAssetId(map, candidateName);
        if (!matched) return false;
        const delRes = await fetch(
          `https://api.github.com/repos/${owner}/${repo}/releases/assets/${matched.id}`,
          { method: 'DELETE', headers: ghHeaders }
        );
        if (delRes.ok || delRes.status === 404) {
          map.delete(matched.matchedName);
          return true;
        }
        return false;
      };

      await deleteMatchingAssetIfExists(assetMap, fileName);

      const uploadAssetWithName = async (assetName: string): Promise<{ status: number; text: string }> => {
        const uploadUrl = `https://uploads.github.com/repos/${owner}/${repo}/releases/${releaseId}/assets?name=${encodeURIComponent(
          assetName
        )}`;
        params.onProgress?.('uploading_github', 0);

        if (filePath) {
          return uploadFileStreamToGitHub({
            uploadUrl,
            headers: ghHeaders,
            filePath,
            fileSize,
            onProgress: (bytesSent) => params.onProgress?.('uploading_github', bytesSent),
            signal: params.signal,
          });
        }

        const assetRes = await fetch(uploadUrl, {
          method: 'POST',
          headers: {
            ...ghHeaders,
            'Content-Type': 'application/octet-stream',
            'Content-Length': String(fileSize),
          },
          body: new Uint8Array(buffer || Buffer.alloc(0)),
          signal: params.signal,
        });
        return {
          status: assetRes.status,
          text: await assetRes.text().catch(() => ''),
        };
      };

      let { status: assetStatus, text: assetText } = await uploadAssetWithName(fileName);

      // Recover automatically from GitHub 422 Validation Failed (already_exists due to name normalization or invalid chars)
      if (assetStatus === 422 && !params.signal?.aborted) {
        const safeName = toSafeGitHubAssetFilename(fileName);
        const isAlreadyExists = assetText.includes('already_exists');
        const refreshedMap = await fetchReleaseAssetMap(releaseId);
        if (prep && prep.releaseTag === tag) {
          prep.existingAssets = refreshedMap;
        }

        if (isAlreadyExists) {
          const removed =
            (await deleteMatchingAssetIfExists(refreshedMap, fileName)) ||
            (await deleteMatchingAssetIfExists(refreshedMap, safeName));
          if (removed) {
            await new Promise((r) => setTimeout(r, 300));
            const retryRes = await uploadAssetWithName(fileName);
            assetStatus = retryRes.status;
            assetText = retryRes.text;
          }
        }

        // If filename characters still cause 422, clean up any duplicate safe-named asset and retry with ASCII-safe name
        if (assetStatus === 422 && safeName !== fileName && !params.signal?.aborted) {
          await deleteMatchingAssetIfExists(refreshedMap, safeName);
          const safeRes = await uploadAssetWithName(safeName);
          assetStatus = safeRes.status;
          assetText = safeRes.text;
        }
      }

      if (assetStatus < 200 || assetStatus >= 300) {
        return {
          status: assetStatus,
          body: {
            error: formatGitHubUploadError(
              assetStatus,
              assetText,
              'Tải lên Release Asset thất bại'
            ),
          },
        };
      }

      const asset = JSON.parse(assetText) as {
        id: number;
        name: string;
        browser_download_url: string;
        url: string;
        size: number;
      };

      return {
        status: 200,
        body: {
          ok: true,
          mode: 'release',
          track: {
            id: `rel-${asset.id}`,
            name: asset.name,
            url: asset.browser_download_url,
            apiUrl: asset.url,
            isReleaseAsset: true,
            releaseTag: tag,
            isPrivate,
            type: detected.type,
            ext: detected.ext,
            size: asset.size || fileSize,
            source: `${owner}/${repo} · Release ${tag}${isPrivate ? ' (Private)' : ''}`,
          },
        },
      };
    }

    // Contents API upload
    const fileBuffer = buffer ?? (filePath ? await fs.promises.readFile(filePath) : Buffer.alloc(0));
    const targetPath = buildGitHubUploadPath(folder, fileName);
    const encodedPath = encodeGitHubPathSegments(targetPath);
    const contentsApiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${encodedPath}`;

    let existingSha: string | undefined;
    const existingRes = await fetch(`${contentsApiUrl}?ref=${encodeURIComponent(effectiveBranch)}`, {
      headers: ghHeaders,
    });
    if (existingRes.ok) {
      const existingJson = (await existingRes.json()) as { sha?: string };
      existingSha = existingJson.sha;
    }

    const putRes = await fetch(contentsApiUrl, {
      method: 'PUT',
      headers: { ...ghHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: `Upload ${fileName} via GitStream MV`,
        content: fileBuffer.toString('base64'),
        branch: effectiveBranch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    });

    if (!putRes.ok) {
      const errText = await putRes.text().catch(() => '');
      return {
        status: putRes.status,
        body: {
          error: formatGitHubUploadError(putRes.status, errText, 'Tải lên GitHub thất bại'),
        },
      };
    }

    const putData = (await putRes.json()) as {
      content?: {
        sha?: string;
        name?: string;
        path?: string;
        size?: number;
        download_url?: string;
      };
    };

    const finalPath = putData.content?.path || targetPath;
    return {
      status: 200,
      body: {
        ok: true,
        mode: 'contents',
        track: {
          id: `gh-${putData.content?.sha || finalPath}`,
          name: putData.content?.name || fileName,
          url:
            putData.content?.download_url ||
            `https://raw.githubusercontent.com/${owner}/${repo}/${effectiveBranch}/${finalPath}`,
          apiUrl: `https://api.github.com/repos/${owner}/${repo}/contents/${finalPath}?ref=${encodeURIComponent(
            effectiveBranch
          )}`,
          isPrivate,
          type: detected.type,
          ext: detected.ext,
          size: putData.content?.size || fileSize,
          source: `${owner}/${repo}${isPrivate ? ' (Private)' : ''}`,
        },
      },
    };
  };

  app.post('/api/github/upload/prepare', async (req: Request, res: Response) => {
    cleanupStaleChunkSessions();
    const { token, authScheme } = resolveUploadAuth(req);
    if (!token) {
      res.status(401).json({ error: 'Vui lòng đăng nhập GitHub trước khi tải tệp lên Repo.' });
      return;
    }

    const body = req.body as {
      owner?: string;
      repo?: string;
      branch?: string;
      releaseTag?: string;
      mode?: string;
    };

    const owner = String(body.owner || '').trim();
    const repo = String(body.repo || '').trim();
    const branch = String(body.branch || 'main').trim() || 'main';
    const releaseTag = normalizeReleaseTag(String(body.releaseTag || '')) || 'media-uploads';
    const mode = String(body.mode || 'auto').trim();

    const slugPattern = /^[a-zA-Z0-9._-]+$/;
    if (!slugPattern.test(owner) || !slugPattern.test(repo)) {
      res.status(400).json({ error: 'Tên owner/repo không hợp lệ.' });
      return;
    }

    try {
      const resolved = await resolveBatchUploadContext({
        token,
        authScheme,
        owner,
        repo,
        branch,
        releaseTag,
        needRelease: mode !== 'contents',
      });
      if (!resolved.context) {
        res.status(resolved.status).json({ error: resolved.error || 'Không thể kiểm tra Repo.' });
        return;
      }
      preparedUploads.set(resolved.context.id, resolved.context);
      res.json({
        ok: true,
        prepareId: resolved.context.id,
        isPrivate: resolved.context.isPrivate,
        defaultBranch: resolved.context.defaultBranch,
        releaseId: resolved.context.releaseId,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      res.status(502).json({ error: `Không thể kết nối GitHub${msg ? `: ${msg}` : '.'}` });
    }
  });

  app.post('/api/github/upload/init', async (req: Request, res: Response) => {
    cleanupStaleChunkSessions();
    const { token, authScheme } = resolveUploadAuth(req);
    if (!token) {
      res.status(401).json({ error: 'Vui lòng đăng nhập GitHub trước khi tải tệp lên Repo.' });
      return;
    }

    const body = req.body as {
      owner?: string;
      repo?: string;
      branch?: string;
      path?: string;
      fileName?: string;
      releaseTag?: string;
      mode?: string;
      prepareId?: string;
      totalBytes?: number;
      totalChunks?: number;
    };

    const owner = String(body.owner || '').trim();
    const repo = String(body.repo || '').trim();
    const branch = String(body.branch || 'main').trim() || 'main';
    const folder = String(body.path || '');
    const fileName = String(body.fileName || '').trim();
    const releaseTag = normalizeReleaseTag(String(body.releaseTag || '')) || 'media-uploads';
    const mode = String(body.mode || 'auto').trim();
    const prepareId = typeof body.prepareId === 'string' ? body.prepareId.trim() : undefined;
    const totalBytes = typeof body.totalBytes === 'number' && body.totalBytes > 0 ? body.totalBytes : undefined;
    const totalChunks = typeof body.totalChunks === 'number' && body.totalChunks > 0 ? body.totalChunks : undefined;

    const slugPattern = /^[a-zA-Z0-9._-]+$/;
    if (!slugPattern.test(owner) || !slugPattern.test(repo)) {
      res.status(400).json({ error: 'Tên owner/repo không hợp lệ.' });
      return;
    }
    if (!fileName || !detectMediaType(fileName)) {
      res.status(400).json({ error: `Định dạng tệp "${fileName || 'trống'}" không được hỗ trợ.` });
      return;
    }

    const id = crypto.randomUUID();
    const filePath = path.join(os.tmpdir(), `gitstream-upload-${id}.bin`);
    await fs.promises.writeFile(filePath, Buffer.alloc(0));

    const prep = prepareId ? preparedUploads.get(prepareId) : undefined;
    const canLiveStreamRelease = Boolean(
      prep &&
        prep.owner === owner &&
        prep.repo === repo &&
        prep.releaseTag === releaseTag &&
        prep.releaseId &&
        totalBytes &&
        totalBytes > 0 &&
        totalChunks &&
        totalChunks > 0 &&
        (mode === 'release' || (mode === 'auto' && totalBytes > 25 * 1024 * 1024))
    );

    const session: ChunkUploadSession = {
      id,
      filePath,
      owner,
      repo,
      branch,
      folder,
      fileName,
      releaseTag,
      mode,
      prepareId,
      token,
      authScheme,
      bytesReceived: 0,
      writtenOffsets: new Set<number>(),
      totalBytes,
      totalChunks,
      createdAt: Date.now(),
      status: 'receiving',
    };

    if (canLiveStreamRelease && prep && prep.releaseId && totalBytes) {
      const ac = new AbortController();
      const passThrough = new PassThrough({ highWaterMark: 2 * 1024 * 1024 });
      session.liveStreamActive = true;
      session.stage = 'uploading_github';
      session.githubBytesSent = 0;
      session.passThrough = passThrough;
      session.pendingStreamChunks = new Map<number, Buffer>();
      session.nextStreamIndex = 0;
      session.abortController = ac;

      const ghHeaders = {
        Authorization: `${authScheme} ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'GitStream-MV-Player',
      };

      session.liveUploadPromise = (async () => {
        try {
          const matched = findMatchingReleaseAssetId(prep.existingAssets, fileName);
          if (matched) {
            const delRes = await fetch(
              `https://api.github.com/repos/${owner}/${repo}/releases/assets/${matched.id}`,
              { method: 'DELETE', headers: ghHeaders, signal: ac.signal }
            );
            if (delRes.ok || delRes.status === 404) {
              prep.existingAssets.delete(matched.matchedName);
            }
          }
          const uploadUrl = `https://uploads.github.com/repos/${owner}/${repo}/releases/${prep.releaseId}/assets?name=${encodeURIComponent(
            fileName
          )}`;
          const liveRes = await uploadReadableStreamToGitHub({
            uploadUrl,
            headers: ghHeaders,
            stream: passThrough,
            fileSize: totalBytes,
            signal: ac.signal,
          });
          if (liveRes.status < 200 || liveRes.status >= 300) {
            session.pendingStreamChunks?.clear();
            if (!passThrough.destroyed) passThrough.destroy();
          }
          return liveRes;
        } catch (err) {
          session.pendingStreamChunks?.clear();
          if (!passThrough.destroyed) passThrough.destroy();
          return {
            status: 599,
            text: err instanceof Error ? err.message : 'Stream connection interrupted',
          };
        }
      })();
    }

    chunkSessions.set(id, session);
    res.json({ ok: true, uploadId: id, chunkSize: UPLOAD_CHUNK_SIZE });
  });

  app.post(
    '/api/github/upload/chunk',
    express.raw({ type: '*/*', limit: '24mb' }),
    async (req: Request, res: Response) => {
      const uploadId = String(req.headers['x-upload-id'] || '').trim();
      const session = chunkSessions.get(uploadId);
      if (!session || session.status === 'cancelled') {
        res.status(404).json({ error: 'Phiên tải lên đã hết hạn hoặc đã bị hủy.' });
        return;
      }
      const chunk = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (chunk.length === 0) {
        res.status(400).json({ error: 'Mảnh dữ liệu tải lên đang rỗng.' });
        return;
      }
      const rawOffset = req.headers['x-chunk-offset'];
      const hasOffset = typeof rawOffset === 'string' && /^\d+$/.test(rawOffset.trim());
      const offset = hasOffset ? Number(rawOffset.trim()) : -1;
      const rawIndex = req.headers['x-chunk-index'];
      const chunkIndex =
        typeof rawIndex === 'string' && /^\d+$/.test(rawIndex.trim()) ? Number(rawIndex.trim()) : -1;

      try {
        if (offset >= 0) {
          const fh = await fs.promises.open(session.filePath, 'r+');
          try {
            await fh.write(chunk, 0, chunk.length, offset);
          } finally {
            await fh.close();
          }
          if (!session.writtenOffsets.has(offset)) {
            session.writtenOffsets.add(offset);
            session.bytesReceived += chunk.length;
          }
        } else {
          await fs.promises.appendFile(session.filePath, chunk);
          session.bytesReceived += chunk.length;
        }

        if (
          session.liveStreamActive &&
          chunkIndex >= 0 &&
          session.pendingStreamChunks &&
          session.passThrough &&
          !session.passThrough.destroyed &&
          !session.passThrough.writableEnded &&
          chunkIndex >= (session.nextStreamIndex ?? 0) &&
          !session.pendingStreamChunks.has(chunkIndex)
        ) {
          session.pendingStreamChunks.set(chunkIndex, chunk);
          void flushSessionStream(session);
        }

        res.json({
          ok: true,
          bytesReceived: session.bytesReceived,
          githubBytesSent: session.githubBytesSent || 0,
        });
      } catch {
        await cleanupChunkSession(uploadId);
        res.status(500).json({ error: 'Không thể lưu tạm dữ liệu tải lên trên máy chủ.' });
      }
    }
  );

  app.post('/api/github/upload/complete', async (req: Request, res: Response) => {
    const body = req.body as { uploadId?: string };
    const uploadId = String(body.uploadId || '').trim();
    const session = chunkSessions.get(uploadId);
    if (!session) {
      res.status(404).json({ error: 'Phiên tải lên đã hết hạn hoặc không tồn tại.' });
      return;
    }

    if (session.status === 'processing') {
      res.status(202).json({ ok: true, uploadId, status: 'processing' });
      return;
    }

    try {
      const stat = await fs.promises.stat(session.filePath);
      if (stat.size === 0) {
        await cleanupChunkSession(uploadId);
        res.status(400).json({ error: 'Tệp tải lên đang rỗng.' });
        return;
      }

      session.status = 'processing';
      session.stage = 'uploading_github';
      session.totalBytes = stat.size;
      if (!session.liveStreamActive) {
        session.githubBytesSent = 0;
      }
      const ac = session.abortController ?? new AbortController();
      session.abortController = ac;

      res.status(202).json({ ok: true, uploadId, status: 'processing', totalBytes: stat.size });

      const preparedContext = session.prepareId ? preparedUploads.get(session.prepareId) : undefined;

      void (async () => {
        try {
          let result: { status: number; body: Record<string, unknown> } | undefined;

          if (session.liveUploadPromise) {
            void flushSessionStream(session);
            const liveRes = await session.liveUploadPromise;
            if (liveRes.status >= 200 && liveRes.status < 300) {
              const detected = detectMediaType(session.fileName)!;
              const asset = JSON.parse(liveRes.text) as {
                id: number;
                name: string;
                browser_download_url: string;
                url: string;
                size: number;
              };
              const isPrivate = Boolean(preparedContext?.isPrivate);
              result = {
                status: 200,
                body: {
                  ok: true,
                  mode: 'release',
                  track: {
                    id: `rel-${asset.id}`,
                    name: asset.name,
                    url: asset.browser_download_url,
                    apiUrl: asset.url,
                    isReleaseAsset: true,
                    releaseTag: session.releaseTag,
                    isPrivate,
                    type: detected.type,
                    ext: detected.ext,
                    size: asset.size || stat.size,
                    source: `${session.owner}/${session.repo} · Release ${session.releaseTag}${
                      isPrivate ? ' (Private)' : ''
                    }`,
                  },
                },
              };
            }
          }

          // Fallback / 422 auto-recovery using the full /tmp file
          if (!result && !ac.signal.aborted) {
            session.githubBytesSent = 0;
            result = await performGitHubUpload({
              token: session.token,
              authScheme: session.authScheme,
              owner: session.owner,
              repo: session.repo,
              branch: session.branch,
              folder: session.folder,
              fileName: session.fileName,
              releaseTag: session.releaseTag,
              requestedMode: session.mode,
              preparedContext,
              filePath: session.filePath,
              fileSize: stat.size,
              signal: ac.signal,
              onProgress: (stage, bytesSent) => {
                session.stage = stage;
                if (typeof bytesSent === 'number') {
                  session.githubBytesSent = bytesSent;
                }
              },
            });
          }

          if (result && result.status >= 200 && result.status < 300 && result.body.track) {
            session.status = 'done';
            session.githubBytesSent = stat.size;
            session.resultTrack = result.body.track as Record<string, unknown>;
          } else if (result) {
            session.status = 'error';
            session.error =
              typeof result.body.error === 'string'
                ? result.body.error
                : `Tải lên thất bại (Mã ${result.status}).`;
          }
        } catch (err) {
          if (session.status !== 'cancelled') {
            session.status = 'error';
            session.error =
              err instanceof Error && err.message
                ? err.message
                : 'Lỗi kết nối khi đẩy tệp lên GitHub.';
          }
        } finally {
          session.pendingStreamChunks?.clear();
          await fs.promises.unlink(session.filePath).catch(() => {});
        }
      })();
    } catch {
      await cleanupChunkSession(uploadId);
      res.status(500).json({ error: 'Không tìm thấy tệp tạm trên máy chủ.' });
    }
  });

  app.get('/api/github/upload/status/:uploadId', async (req: Request, res: Response) => {
    const uploadId = String(req.params.uploadId || '').trim();
    const session = chunkSessions.get(uploadId);
    if (!session) {
      res.status(404).json({ error: 'Phiên tải lên đã hết hạn hoặc không tồn tại.' });
      return;
    }

    const payload = {
      ok: session.status !== 'error' && session.status !== 'cancelled',
      status: session.status,
      stage: session.stage || 'processing',
      githubBytesSent: session.githubBytesSent || 0,
      totalBytes: session.totalBytes || session.bytesReceived || 0,
      track: session.resultTrack,
      error: session.error,
    };

    if (session.status === 'done' || session.status === 'error' || session.status === 'cancelled') {
      chunkSessions.delete(uploadId);
    }

    res.json(payload);
  });

  app.post('/api/github/upload/cancel', async (req: Request, res: Response) => {
    const body = req.body as { uploadId?: string; uploadIds?: string[] };
    const ids = new Set<string>();
    if (typeof body.uploadId === 'string' && body.uploadId.trim()) {
      ids.add(body.uploadId.trim());
    }
    if (Array.isArray(body.uploadIds)) {
      for (const id of body.uploadIds) {
        if (typeof id === 'string' && id.trim()) ids.add(id.trim());
      }
    }
    for (const uploadId of ids) {
      const session = chunkSessions.get(uploadId);
      if (session) {
        session.status = 'cancelled';
        session.abortController?.abort();
        await cleanupChunkSession(uploadId);
      }
    }
    res.json({ ok: true });
  });

  app.post(
    '/api/github/upload',
    express.raw({ type: '*/*', limit: '25mb' }),
    async (req: Request, res: Response) => {
      const { token, authScheme } = resolveUploadAuth(req);
      if (!token) {
        res.status(401).json({ error: 'Vui lòng đăng nhập GitHub trước khi tải tệp lên Repo.' });
        return;
      }

      const owner = String(req.headers['x-github-owner'] || '').trim();
      const repo = String(req.headers['x-github-repo'] || '').trim();
      const branch = String(req.headers['x-github-branch'] || 'main').trim() || 'main';
      const folder = decodeHeader(req.headers['x-github-path']);
      const fileName = decodeHeader(req.headers['x-file-name']).trim();
      const requestedMode = String(req.headers['x-upload-mode'] || 'auto').trim();
      const rawReleaseTag = decodeHeader(req.headers['x-release-tag']);
      const releaseTag = normalizeReleaseTag(rawReleaseTag) || 'media-uploads';

      const slugPattern = /^[a-zA-Z0-9._-]+$/;
      if (!slugPattern.test(owner) || !slugPattern.test(repo)) {
        res.status(400).json({ error: 'Tên owner/repo không hợp lệ.' });
        return;
      }
      if (!fileName) {
        res.status(400).json({ error: 'Thiếu tên tệp tải lên.' });
        return;
      }

      const fileBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (fileBuffer.length === 0) {
        res.status(400).json({ error: 'Tệp tải lên đang rỗng.' });
        return;
      }

      try {
        const result = await performGitHubUpload({
          token,
          authScheme,
          owner,
          repo,
          branch,
          folder,
          fileName,
          releaseTag,
          requestedMode,
          buffer: fileBuffer,
          fileSize: fileBuffer.length,
        });
        res.status(result.status).json(result.body);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        res.status(502).json({
          error: `Lỗi kết nối khi tải tệp lên GitHub${msg ? `: ${msg}` : '.'}`,
        });
      }
    }
  );

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`GitStream MV server running on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
