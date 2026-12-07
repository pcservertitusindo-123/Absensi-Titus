import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_VERIFIER_EMAIL = 'pcservertitusindo@gmail.com';
const DATA_DIR = path.resolve(__dirname, '.data');
const STATE_FILE = path.join(DATA_DIR, 'verifier-state.json');

const SESSION_SECRET: Buffer = process.env.SESSION_SECRET
  ? Buffer.from(process.env.SESSION_SECRET, 'utf8')
  : crypto.randomBytes(32);

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 10;

interface ClaimedCredential {
  salt: string;
  passwordHash: string;
  claimedByEmail: string;
  claimedAt: string;
}

interface VerifierStoreState {
  registeredEmails: string[];
  claimedCredential: ClaimedCredential | null;
}

interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: 'verifier';
  iat: number;
  exp: number;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const loginAttemptsByIp = new Map<string, RateLimitEntry>();

function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getEnvVerifierPassword(): string {
  return (process.env.VERIFIER_PASSWORD || '').trim();
}

function getEnvExtraEmails(): string[] {
  const raw = process.env.VERIFIER_EMAILS || '';
  return raw
    .split(',')
    .map((item) => normalizeEmail(item))
    .filter((em) => Boolean(em) && isValidEmailFormat(em));
}

function loadStoreState(): VerifierStoreState {
  const defaultState: VerifierStoreState = {
    registeredEmails: [PRIMARY_VERIFIER_EMAIL],
    claimedCredential: null,
  };

  try {
    if (!fs.existsSync(STATE_FILE)) {
      return defaultState;
    }
    const raw = fs.readFileSync(STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<VerifierStoreState>;
    const emailSet = new Set<string>([
      PRIMARY_VERIFIER_EMAIL,
      ...getEnvExtraEmails(),
      ...(Array.isArray(parsed.registeredEmails)
        ? parsed.registeredEmails.map((e) => normalizeEmail(String(e))).filter(Boolean)
        : []),
    ]);

    const claimed =
      parsed.claimedCredential &&
      typeof parsed.claimedCredential.salt === 'string' &&
      typeof parsed.claimedCredential.passwordHash === 'string'
        ? parsed.claimedCredential
        : null;

    return {
      registeredEmails: Array.from(emailSet),
      claimedCredential: claimed,
    };
  } catch {
    return defaultState;
  }
}

let storeState: VerifierStoreState = loadStoreState();

function persistStoreState(nextState: VerifierStoreState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = `${STATE_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(nextState, null, 2), { mode: 0o600 });
  fs.renameSync(tempFile, STATE_FILE);
}

function getRegisteredEmails(): string[] {
  const merged = new Set<string>([
    PRIMARY_VERIFIER_EMAIL,
    ...getEnvExtraEmails(),
    ...storeState.registeredEmails,
  ]);
  return Array.from(merged);
}

function isRegisteredVerifierEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return Boolean(normalized) && getRegisteredEmails().includes(normalized);
}

function hashPasswordScrypt(password: string): { salt: string; passwordHash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64);
  return {
    salt,
    passwordHash: derived.toString('hex'),
  };
}

function verifyPasswordScrypt(password: string, salt: string, expectedHashHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyEnvPassword(inputPassword: string, envPassword: string): boolean {
  const inputDigest = crypto.createHash('sha256').update(inputPassword, 'utf8').digest();
  const envDigest = crypto.createHash('sha256').update(envPassword, 'utf8').digest();
  return crypto.timingSafeEqual(inputDigest, envDigest);
}

function isVerifierPasswordConfigured(): { configured: boolean; source: 'env' | 'claimed' | 'unconfigured' } {
  if (getEnvVerifierPassword().length > 0) {
    return { configured: true, source: 'env' };
  }
  if (storeState.claimedCredential) {
    return { configured: true, source: 'claimed' };
  }
  return { configured: false, source: 'unconfigured' };
}

function verifyConfiguredPassword(inputPassword: string): boolean {
  const envPassword = getEnvVerifierPassword();
  if (envPassword.length > 0) {
    return verifyEnvPassword(inputPassword, envPassword);
  }
  if (storeState.claimedCredential) {
    return verifyPasswordScrypt(
      inputPassword,
      storeState.claimedCredential.salt,
      storeState.claimedCredential.passwordHash
    );
  }
  return false;
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signSessionToken(payload: SessionPayload): string {
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifySessionToken(authHeader?: string): SessionPayload | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload)) as SessionPayload;
    if (
      !payload ||
      payload.role !== 'verifier' ||
      typeof payload.email !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= Date.now()
    ) {
      return null;
    }
    if (!isRegisteredVerifierEmail(payload.email)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function deriveDisplayName(email: string, providedName?: string): string {
  const trimmed = (providedName || '').trim();
  if (trimmed) return trimmed;
  if (normalizeEmail(email) === PRIMARY_VERIFIER_EMAIL) {
    return 'PC Server Titusindo';
  }
  return email
    .split('@')[0]
    .replace(/[._-]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function buildVerifierUser(email: string, name: string) {
  return {
    id: `verifier-${crypto.createHash('sha256').update(email).digest('hex').slice(0, 12)}`,
    email,
    name,
    picture: '',
    domain: email.split('@')[1] || 'titusindo.com',
    signedInAt: new Date().toISOString(),
    accessMode: 'full' as const,
    hasVerificationAccess: true,
    role: 'Verifikator Presensi · Full Akses',
  };
}

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  for (const [key, entry] of loginAttemptsByIp.entries()) {
    if (entry.resetAt <= now) {
      loginAttemptsByIp.delete(key);
    }
  }
  const existing = loginAttemptsByIp.get(ip);
  if (!existing) return { allowed: true };
  if (existing.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  return { allowed: true };
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const existing = loginAttemptsByIp.get(ip);
  if (!existing || existing.resetAt <= now) {
    loginAttemptsByIp.set(ip, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
  } else {
    existing.count += 1;
  }
}

function clearRateLimit(ip: string): void {
  loginAttemptsByIp.delete(ip);
}

function requireVerifierAuth(req: Request, res: Response, next: NextFunction): void {
  const session = verifySessionToken(req.headers.authorization);
  if (!session) {
    res.status(401).json({ error: 'Sesi verifikator tidak valid atau telah berakhir.' });
    return;
  }
  (req as Request & { verifierSession?: SessionPayload }).verifierSession = session;
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  // Public health check endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, status: 'public' });
  });

  // Check whether verifier password has been configured (env or first-run claimed)
  app.get('/api/auth/verifier-status', (_req: Request, res: Response) => {
    const status = isVerifierPasswordConfigured();
    res.setHeader('Cache-Control', 'no-store');
    res.json(status);
  });

  // One-time bootstrap claim when VERIFIER_PASSWORD env is unset and no claimed hash exists
  app.post('/api/auth/setup-verifier', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const rate = checkRateLimit(ip);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Terlalu banyak percobaan. Silakan coba lagi dalam ${rate.retryAfterSec} detik.`,
      });
      return;
    }

    const currentStatus = isVerifierPasswordConfigured();
    if (currentStatus.configured) {
      res.status(409).json({
        error: 'Password verifikator sudah dikonfigurasi. Silakan masuk dengan email dan password.',
      });
      return;
    }

    const body = req.body as { email?: unknown; password?: unknown; name?: unknown };
    const email = typeof body.email === 'string' ? normalizeEmail(body.email) : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const rawName = typeof body.name === 'string' ? body.name : '';

    if (!email || !isValidEmailFormat(email)) {
      res.status(400).json({ error: 'Masukkan alamat email verifikator yang valid.' });
      return;
    }

    if (!isRegisteredVerifierEmail(email)) {
      recordFailedAttempt(ip);
      res.status(403).json({
        error: 'Email tersebut tidak terdaftar sebagai Verifikator Presensi.',
      });
      return;
    }

    if (password.length < 8 || password.length > 128) {
      res.status(400).json({
        error: 'Password verifikator harus terdiri dari 8 hingga 128 karakter.',
      });
      return;
    }

    const { salt, passwordHash } = hashPasswordScrypt(password);
    const nextState: VerifierStoreState = {
      registeredEmails: getRegisteredEmails(),
      claimedCredential: {
        salt,
        passwordHash,
        claimedByEmail: email,
        claimedAt: new Date().toISOString(),
      },
    };

    try {
      persistStoreState(nextState);
      storeState = nextState;
    } catch {
      res.status(500).json({ error: 'Gagal menyimpan konfigurasi password verifikator.' });
      return;
    }

    clearRateLimit(ip);
    const displayName = deriveDisplayName(email, rawName);
    const now = Date.now();
    const token = signSessionToken({
      sub: email,
      email,
      name: displayName,
      role: 'verifier',
      iat: now,
      exp: now + TOKEN_TTL_MS,
    });

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      token,
      user: buildVerifierUser(email, displayName),
    });
  });

  // Manual Email + Password login for Verifier (Mode Full Akses)
  app.post('/api/auth/login-verifier', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const rate = checkRateLimit(ip);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${rate.retryAfterSec} detik.`,
      });
      return;
    }

    const status = isVerifierPasswordConfigured();
    if (!status.configured) {
      res.status(409).json({
        error: 'Password verifikator belum dikonfigurasi.',
        needsSetup: true,
      });
      return;
    }

    const body = req.body as { email?: unknown; password?: unknown; name?: unknown };
    const email = typeof body.email === 'string' ? normalizeEmail(body.email) : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const rawName = typeof body.name === 'string' ? body.name : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email dan password verifikator wajib diisi.' });
      return;
    }

    const emailValid = isRegisteredVerifierEmail(email);
    const passwordValid = verifyConfiguredPassword(password);

    if (!emailValid || !passwordValid) {
      recordFailedAttempt(ip);
      res.status(401).json({
        error: 'Email atau password verifikator tidak valid.',
      });
      return;
    }

    clearRateLimit(ip);
    const displayName = deriveDisplayName(email, rawName);
    const now = Date.now();
    const token = signSessionToken({
      sub: email,
      email,
      name: displayName,
      role: 'verifier',
      iat: now,
      exp: now + TOKEN_TTL_MS,
    });

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      token,
      user: buildVerifierUser(email, displayName),
    });
  });

  // Validate current Bearer session
  app.get('/api/auth/session', requireVerifierAuth, (req: Request, res: Response) => {
    const session = (req as Request & { verifierSession: SessionPayload }).verifierSession;
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      valid: true,
      user: buildVerifierUser(session.email, session.name),
    });
  });

  // Get registered verifier emails (authenticated verifiers only)
  app.get('/api/auth/verifiers', requireVerifierAuth, (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      emails: getRegisteredEmails(),
      primaryEmail: PRIMARY_VERIFIER_EMAIL,
    });
  });

  // Add a registered verifier email (authenticated verifiers only)
  app.post('/api/auth/verifiers', requireVerifierAuth, (req: Request, res: Response) => {
    const body = req.body as { email?: unknown };
    const email = typeof body.email === 'string' ? normalizeEmail(body.email) : '';

    if (!email || !isValidEmailFormat(email)) {
      res.status(400).json({ error: 'Format alamat email tidak valid.' });
      return;
    }

    const current = getRegisteredEmails();
    if (current.includes(email)) {
      res.status(409).json({
        error: 'Email tersebut sudah terdaftar sebagai verifikator.',
        emails: current,
      });
      return;
    }

    const nextState: VerifierStoreState = {
      ...storeState,
      registeredEmails: [...current, email],
    };

    try {
      persistStoreState(nextState);
      storeState = nextState;
      res.json({ ok: true, emails: getRegisteredEmails() });
    } catch {
      res.status(500).json({ error: 'Gagal menyimpan daftar email verifikator.' });
    }
  });

  // Remove a registered verifier email (authenticated verifiers only)
  app.delete('/api/auth/verifiers', requireVerifierAuth, (req: Request, res: Response) => {
    const body = req.body as { email?: unknown };
    const email = typeof body.email === 'string' ? normalizeEmail(body.email) : '';

    if (!email) {
      res.status(400).json({ error: 'Email verifikator wajib disertakan.' });
      return;
    }

    if (email === PRIMARY_VERIFIER_EMAIL) {
      res.status(400).json({
        error: 'Email verifikator utama tidak dapat dihapus.',
        emails: getRegisteredEmails(),
      });
      return;
    }

    const updated = getRegisteredEmails().filter((em) => em !== email);
    const nextState: VerifierStoreState = {
      ...storeState,
      registeredEmails: updated,
    };

    try {
      persistStoreState(nextState);
      storeState = nextState;
      res.json({ ok: true, emails: getRegisteredEmails() });
    } catch {
      res.status(500).json({ error: 'Gagal memperbarui daftar email verifikator.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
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
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
