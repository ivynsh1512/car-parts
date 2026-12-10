import crypto from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { getDb } from './db';

const COOKIE_NAME = 'm2k_session';
const SECRET = process.env.ERP_SESSION_SECRET || 'm2k-enterprises-dev-hmac-secret-2026';

export interface SessionUser {
  id: string;
  name: string;
  username: string;
  roleId: string;
  roleName: string;
  maxDiscountPct: number;
  monthlyTarget: number;
  avatarColor: string;
  permissions: Record<string, boolean>;
}

export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPin(pin: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(pin, salt, 32);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function signSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Date.now() + 1000 * 60 * 60 * 24 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): { uid: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed.uid || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return { uid: parsed.uid };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const hdrs = await headers();
  const authHeader = hdrs.get('authorization') || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const store = await cookies();
  const token = bearer || store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const verified = verifySessionToken(token);
  if (!verified) return null;

  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.username, u.role_id, u.monthly_target, u.avatar_color, u.can_login,
              r.name as role_name, r.max_discount_pct, r.permissions_json
       FROM users u JOIN roles r ON u.role_id = r.id
       WHERE u.id = ?`
    )
    .get(verified.uid) as Record<string, unknown> | undefined;

  if (!row || !row.can_login) return null;

  return {
    id: String(row.id),
    name: String(row.name),
    username: String(row.username),
    roleId: String(row.role_id),
    roleName: String(row.role_name),
    maxDiscountPct: Number(row.max_discount_pct),
    monthlyTarget: Number(row.monthly_target),
    avatarColor: String(row.avatar_color),
    permissions: JSON.parse(String(row.permissions_json)),
  };
}

export const SESSION_COOKIE_NAME = COOKIE_NAME;
