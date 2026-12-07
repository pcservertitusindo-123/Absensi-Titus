import { GoogleUser, LoginAccessMode } from '../types/auth';

export const PRIMARY_VERIFIER_EMAIL = 'pcservertitusindo@gmail.com';
export const VERIFIER_STORAGE_KEY = 'presensi_registered_verifier_emails';
const VERIFIER_MIGRATION_KEY = 'presensi_verifier_migration_version';
const VERIFIER_MIGRATION_VERSION = 'v2_pcservertitusindo';

export const DEFAULT_VERIFIER_EMAILS: readonly string[] = [
  PRIMARY_VERIFIER_EMAIL,
];

export interface VerifierStatusResponse {
  configured: boolean;
  source: 'env' | 'claimed' | 'unconfigured';
}

export interface VerifierAuthResponse {
  token: string;
  user: GoogleUser;
}

export function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

function ensureVerifierMigrated(): void {
  try {
    if (localStorage.getItem(VERIFIER_MIGRATION_KEY) === VERIFIER_MIGRATION_VERSION) {
      return;
    }
    const saved = localStorage.getItem(VERIFIER_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        const cleaned = parsed
          .map((item) => normalizeEmail(String(item)))
          .filter((em) => Boolean(em) && em !== 'mario.hosen@titusindo.com');
        const next = Array.from(
          new Set([normalizeEmail(PRIMARY_VERIFIER_EMAIL), ...cleaned])
        );
        localStorage.setItem(VERIFIER_STORAGE_KEY, JSON.stringify(next));
      }
    }
    localStorage.setItem(VERIFIER_MIGRATION_KEY, VERIFIER_MIGRATION_VERSION);
  } catch {
    // Ignore storage errors
  }
}

export function getRegisteredVerifierEmails(): string[] {
  ensureVerifierMigrated();
  try {
    const saved = localStorage.getItem(VERIFIER_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        const merged = new Set<string>([
          ...DEFAULT_VERIFIER_EMAILS.map(normalizeEmail),
          ...parsed.map((item) => normalizeEmail(String(item))).filter(Boolean),
        ]);
        return Array.from(merged);
      }
    }
  } catch {
    // Fallback to default registered verifier list
  }
  return [...DEFAULT_VERIFIER_EMAILS];
}

export function isRegisteredVerifierEmail(email?: string | null): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  return getRegisteredVerifierEmails().includes(normalized);
}

export function addRegisteredVerifierEmail(
  rawEmail: string
): { ok: boolean; error?: string; emails: string[] } {
  const normalized = normalizeEmail(rawEmail);
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return {
      ok: false,
      error: 'Format alamat email tidak valid.',
      emails: getRegisteredVerifierEmails(),
    };
  }

  const current = getRegisteredVerifierEmails();
  if (current.includes(normalized)) {
    return {
      ok: false,
      error: 'Email tersebut sudah terdaftar sebagai verifikator.',
      emails: current,
    };
  }

  const updated = [...current, normalized];
  try {
    localStorage.setItem(VERIFIER_STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Gagal menyimpan daftar email verifikator:', e);
  }
  return { ok: true, emails: updated };
}

export function removeRegisteredVerifierEmail(
  rawEmail: string
): { ok: boolean; error?: string; emails: string[] } {
  const normalized = normalizeEmail(rawEmail);
  if (normalized === normalizeEmail(PRIMARY_VERIFIER_EMAIL)) {
    return {
      ok: false,
      error: 'Email verifikator utama tidak dapat dihapus.',
      emails: getRegisteredVerifierEmails(),
    };
  }

  const updated = getRegisteredVerifierEmails().filter((e) => e !== normalized);
  try {
    localStorage.setItem(VERIFIER_STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Gagal memperbarui daftar email verifikator:', e);
  }
  return { ok: true, emails: updated };
}

export function resolveEffectiveAccessMode(
  user: GoogleUser | null,
  authToken?: string | null
): LoginAccessMode {
  if (!user) return 'guest';
  if (user.accessMode === 'full' && Boolean(authToken)) {
    return 'full';
  }
  return 'guest';
}

function isJsonResponse(res: Response): boolean {
  const contentType = res.headers.get('content-type') || '';
  return contentType.toLowerCase().includes('application/json');
}

const STATIC_HOSTING_AUTH_ERROR =
  'Server autentikasi (/api/auth) tidak tersedia pada hosting statis. Gunakan Firebase App Hosting / Cloud Run untuk mengaktifkan Login Verifikator, atau lanjutkan dengan Mode Publik (Read-Only).';

export async function fetchVerifierStatus(): Promise<VerifierStatusResponse> {
  const res = await fetch('/api/auth/verifier-status', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!isJsonResponse(res)) {
    throw new Error(STATIC_HOSTING_AUTH_ERROR);
  }
  if (!res.ok) {
    throw new Error('Gagal memeriksa status konfigurasi verifikator.');
  }
  return res.json();
}

export async function setupFirstRunVerifier(payload: {
  email: string;
  password: string;
  name?: string;
}): Promise<VerifierAuthResponse> {
  const res = await fetch('/api/auth/setup-verifier', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!isJsonResponse(res)) {
    throw new Error(STATIC_HOSTING_AUTH_ERROR);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Gagal menyimpan password verifikator.');
  }
  return data as VerifierAuthResponse;
}

export async function loginVerifier(payload: {
  email: string;
  password: string;
  name?: string;
}): Promise<VerifierAuthResponse> {
  const res = await fetch('/api/auth/login-verifier', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!isJsonResponse(res)) {
    throw new Error(STATIC_HOSTING_AUTH_ERROR);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Email atau password verifikator tidak valid.') as Error & {
      needsSetup?: boolean;
    };
    err.needsSetup = Boolean(data.needsSetup);
    throw err;
  }
  return data as VerifierAuthResponse;
}

export async function fetchServerVerifiers(token: string): Promise<string[]> {
  const res = await fetch('/api/auth/verifiers', {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) {
    throw new Error('Gagal memuat daftar verifikator.');
  }
  const data = (await res.json()) as { emails?: string[] };
  return Array.isArray(data.emails) ? data.emails : [...DEFAULT_VERIFIER_EMAILS];
}

export async function addServerVerifier(
  token: string,
  email: string
): Promise<{ ok: boolean; error?: string; emails: string[] }> {
  const res = await fetch('/api/auth/verifiers', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ email }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      error: data.error || 'Gagal menambah email verifikator.',
      emails: Array.isArray(data.emails) ? data.emails : getRegisteredVerifierEmails(),
    };
  }
  return {
    ok: true,
    emails: Array.isArray(data.emails) ? data.emails : getRegisteredVerifierEmails(),
  };
}

export async function removeServerVerifier(
  token: string,
  email: string
): Promise<{ ok: boolean; error?: string; emails: string[] }> {
  const res = await fetch('/api/auth/verifiers', {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ email }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      error: data.error || 'Gagal menghapus email verifikator.',
      emails: Array.isArray(data.emails) ? data.emails : getRegisteredVerifierEmails(),
    };
  }
  return {
    ok: true,
    emails: Array.isArray(data.emails) ? data.emails : getRegisteredVerifierEmails(),
  };
}
