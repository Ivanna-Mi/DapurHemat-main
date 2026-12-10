import crypto from 'crypto';
import { Router, type Request, type Response } from 'express';
import { getSupabaseClient } from '../lib/supabase.ts';

export const authRouter = Router();

interface StoredUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  kitchenId: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  kitchenId: string;
  isGuest?: boolean;
}

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_SECRET =
  process.env.AUTH_SESSION_SECRET?.trim() ||
  crypto.randomBytes(32).toString('hex');

const memoryUsers = new Map<string, StoredUser>();

function normalizeEmail(raw: unknown): string {
  return String(raw ?? '').trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 120;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function signSessionToken(user: PublicUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      name: user.name,
      kitchenId: user.kitchenId,
      isGuest: Boolean(user.isGuest),
      exp: Date.now() + SESSION_TTL_MS,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): PublicUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as {
      sub?: string;
      email?: string;
      name?: string;
      kitchenId?: string;
      isGuest?: boolean;
      exp?: number;
    };
    if (!decoded.exp || decoded.exp < Date.now()) return null;
    if (!decoded.sub || !decoded.name || !decoded.kitchenId) return null;
    return {
      id: decoded.sub,
      email: decoded.email ?? '',
      name: decoded.name,
      kitchenId: decoded.kitchenId,
      isGuest: Boolean(decoded.isGuest),
    };
  } catch {
    return null;
  }
}

async function findUserByEmail(email: string): Promise<StoredUser | null> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('app_users')
      .select('id, email, name, password_hash, kitchen_id, created_at')
      .eq('email', email)
      .maybeSingle();

    if (!error && data) {
      return {
        id: String(data.id),
        email: String(data.email),
        name: String(data.name),
        passwordHash: String(data.password_hash),
        kitchenId: String(data.kitchen_id),
        createdAt: String(data.created_at),
      };
    }
  }
  return memoryUsers.get(email) ?? null;
}

async function createUserRecord(user: StoredUser): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { error } = await supabase.from('app_users').insert({
      id: user.id,
      email: user.email,
      name: user.name,
      password_hash: user.passwordHash,
      kitchen_id: user.kitchenId,
    });
    if (!error) return;
  }
  memoryUsers.set(user.email, user);
}

authRouter.post('/register', async (req: Request, res: Response) => {
  try {
    const name = String(req.body?.name ?? '').trim();
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password ?? '');

    if (name.length < 2 || name.length > 60) {
      res.status(400).json({ error: 'Nama minimal 2 karakter.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Format email tidak valid.' });
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'Email sudah terdaftar. Silakan masuk.' });
      return;
    }

    const id = `usr-${crypto.randomUUID()}`;
    const kitchenId = `dh-${crypto.randomBytes(3).toString('hex')}`;
    const newUser: StoredUser = {
      id,
      email,
      name,
      passwordHash: hashPassword(password),
      kitchenId,
      createdAt: new Date().toISOString(),
    };

    await createUserRecord(newUser);

    const publicUser: PublicUser = {
      id: newUser.id,
      email: newUser.email,
      name: newUser.name,
      kitchenId: newUser.kitchenId,
    };

    const token = signSessionToken(publicUser);
    res.status(201).json({ token, user: publicUser });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Gagal mendaftarkan akun. Coba lagi.' });
  }
});

authRouter.post('/login', async (req: Request, res: Response) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password ?? '');

    if (!isValidEmail(email) || password.length < 6) {
      res.status(400).json({ error: 'Masukkan email dan kata sandi yang valid.' });
      return;
    }

    const found = await findUserByEmail(email);
    if (!found || !verifyPassword(password, found.passwordHash)) {
      res.status(401).json({ error: 'Email atau kata sandi salah.' });
      return;
    }

    const publicUser: PublicUser = {
      id: found.id,
      email: found.email,
      name: found.name,
      kitchenId: found.kitchenId,
    };

    const token = signSessionToken(publicUser);
    res.json({ token, user: publicUser });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Gagal masuk ke akun. Coba lagi.' });
  }
});

authRouter.post('/guest', (req: Request, res: Response) => {
  const customName = String(req.body?.name ?? '').trim().slice(0, 40) || 'Rani Kusuma';
  const publicUser: PublicUser = {
    id: `guest-${crypto.randomUUID()}`,
    email: '',
    name: customName,
    kitchenId: 'dapur-rani01',
    isGuest: true,
  };
  const token = signSessionToken(publicUser);
  res.json({ token, user: publicUser });
});

authRouter.get('/me', (req: Request, res: Response) => {
  const authHeader = req.header('authorization') ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Sesi belum masuk.' });
    return;
  }
  const user = verifySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Sesi tidak valid atau sudah kedaluwarsa.' });
    return;
  }
  res.json({ user });
});
