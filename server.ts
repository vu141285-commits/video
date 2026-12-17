import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import {
  decryptSessionPayload,
  encryptSessionPayload,
  isAllowedGitHubStreamUrl,
  parseCookieHeader,
  resolveSessionKey,
  type SessionPayload,
} from './src/utils/sessionCrypto.ts';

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

    if (!isAllowedGitHubStreamUrl(targetUrl)) {
      res.status(400).json({ error: 'URL GitHub không hợp lệ.' });
      return;
    }

    const session = readSessionFromRequest(req);
    const headers: Record<string, string> = {
      'User-Agent': 'GitStream-MV-Player',
      'X-GitHub-Api-Version': '2022-11-28',
      Accept: isReleaseAsset ? 'application/octet-stream' : 'application/vnd.github.raw',
    };

    if (session?.token) {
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

      res.status(upstream.status);
      if (upstream.body) {
        const nodeStream = Readable.fromWeb(upstream.body as unknown as Parameters<typeof Readable.fromWeb>[0]);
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
