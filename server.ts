import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral in-memory HMAC key fallback (process.env override supported if set)
const SESSION_SIGNING_KEY =
  process.env.ADMIN_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

interface ClaimedPasscodeRecord {
  saltHex: string;
  hashHex: string;
}

interface AdminTokenPayload {
  jti: string;
  scope: 'admin_gate';
  iat: number;
  exp: number;
}

type GateSource = 'env' | 'claimed' | 'unclaimed';

// One-time in-memory claimed fallback hash when ADMIN_SITE_PASSCODE is not yet configured in env
let claimedPasscodeRecord: ClaimedPasscodeRecord | null = null;
const revokedTokenIds = new Set<string>();

// Simple per-IP brute-force protection for /api/admin-gate/verify
const MAX_FAILED_ATTEMPTS = 8;
const LOCKOUT_WINDOW_MS = 5 * 60 * 1000;
const failedAttemptsByIp = new Map<string, { count: number; resetAt: number }>();

function getEnvPasscode(): string {
  return (process.env.ADMIN_SITE_PASSCODE || '').trim();
}

function getGateSource(): GateSource {
  if (getEnvPasscode().length > 0) return 'env';
  if (claimedPasscodeRecord !== null) return 'claimed';
  return 'unclaimed';
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function hashPasscodeScrypt(password: string): ClaimedPasscodeRecord {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 64);
  return {
    saltHex: salt.toString('hex'),
    hashHex: derived.toString('hex'),
  };
}

function verifyPasscodeScrypt(password: string, record: ClaimedPasscodeRecord): boolean {
  const salt = Buffer.from(record.saltHex, 'hex');
  const expected = Buffer.from(record.hashHex, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function signAdminGateToken(): string {
  const now = Date.now();
  const payload: AdminTokenPayload = {
    jti: crypto.randomUUID(),
    scope: 'admin_gate',
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encodedPayload, 'utf8')
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifyBearerToken(authHeader: string | undefined): AdminTokenPayload | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const rawToken = authHeader.slice(7).trim();
  const parts = rawToken.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, receivedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encodedPayload, 'utf8')
    .digest('base64url');

  const sigA = Buffer.from(receivedSig, 'utf8');
  const sigB = Buffer.from(expectedSig, 'utf8');
  if (sigA.length !== sigB.length || !crypto.timingSafeEqual(sigA, sigB)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<AdminTokenPayload>;
    if (
      typeof parsed.jti !== 'string' ||
      parsed.scope !== 'admin_gate' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now() ||
      revokedTokenIds.has(parsed.jti)
    ) {
      return null;
    }
    return parsed as AdminTokenPayload;
  } catch {
    return null;
  }
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = failedAttemptsByIp.get(ip);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= MAX_FAILED_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = failedAttemptsByIp.get(ip);
  if (!entry || entry.resetAt <= now) {
    failedAttemptsByIp.set(ip, { count: 1, resetAt: now + LOCKOUT_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Render health check endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ ok: true, service: 'lua-mach-land' });
  });

  // =========================================================================
  // SERVER-VERIFIED ADMIN SITE PASSCODE GATE API
  // =========================================================================
  app.use('/api/admin-gate', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/admin-gate/status', (req: Request, res: Response) => {
    const source = getGateSource();
    const tokenPayload = verifyBearerToken(req.headers.authorization);
    res.json({
      source,
      unlocked: source !== 'unclaimed' && tokenPayload !== null,
    });
  });

  app.post('/api/admin-gate/setup', (req: Request, res: Response) => {
    if (getGateSource() !== 'unclaimed') {
      res.status(409).json({
        error: 'Mật khẩu cổng quản trị đã được thiết lập. Vui lòng đăng nhập bằng mật khẩu.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        error: 'Mật khẩu quản trị cần có độ dài từ 6 đến 128 ký tự.',
      });
      return;
    }

    claimedPasscodeRecord = hashPasscodeScrypt(password);
    const token = signAdminGateToken();
    const source: GateSource = 'claimed';
    res.status(201).json({
      source,
      unlocked: true,
      token,
    });
  });

  app.post('/api/admin-gate/verify', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const limit = checkRateLimit(ip);
    if (!limit.allowed) {
      res.status(429).json({
        error: `Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau ${limit.retryAfterSec} giây.`,
      });
      return;
    }

    const source = getGateSource();
    if (source === 'unclaimed') {
      res.status(409).json({
        error: 'Chưa thiết lập mật khẩu cổng quản trị. Vui lòng tạo mật khẩu lần đầu.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length === 0 || password.length > 128) {
      recordFailedAttempt(ip);
      res.status(401).json({ error: 'Mật khẩu quản trị không chính xác.' });
      return;
    }

    let valid = false;
    if (source === 'env') {
      valid = timingSafeStringEqual(password, getEnvPasscode());
    } else if (claimedPasscodeRecord !== null) {
      valid = verifyPasscodeScrypt(password, claimedPasscodeRecord);
    }

    if (!valid) {
      recordFailedAttempt(ip);
      res.status(401).json({ error: 'Mật khẩu quản trị không chính xác.' });
      return;
    }

    failedAttemptsByIp.delete(ip);
    const token = signAdminGateToken();
    res.json({
      source,
      unlocked: true,
      token,
    });
  });

  app.post('/api/admin-gate/logout', (req: Request, res: Response) => {
    const tokenPayload = verifyBearerToken(req.headers.authorization);
    if (tokenPayload) {
      revokedTokenIds.add(tokenPayload.jti);
    }
    res.json({ ok: true });
  });

  // =========================================================================
  // VITE DEV MIDDLEWARE OR PRODUCTION STATIC ASSETS
  // =========================================================================
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lúa Mạch Land server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
