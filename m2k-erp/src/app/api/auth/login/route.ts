import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';
import { SESSION_COOKIE_NAME, signSessionToken, verifyPin } from '@/lib/auth';

export async function GET() {
  ensureSeeded();
  const db = getDb();
  const users = db
    .prepare(
      `SELECT u.id, u.name, u.username, u.avatar_color, r.name as role_name
       FROM users u JOIN roles r ON u.role_id = r.id
       WHERE u.can_login = 1
       ORDER BY u.id`
    )
    .all();

  const company = db
    .prepare('SELECT name, tagline, city, state FROM company_settings WHERE id = 1')
    .get();

  return NextResponse.json({ users, company });
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  const body = await req.json().catch(() => ({}));
  const userId = String(body.userId || '').trim();
  const pin = String(body.pin || '').trim();

  if (!userId || !pin) {
    return NextResponse.json({ error: 'Select user and enter PIN' }, { status: 400 });
  }

  const db = getDb();
  const user = db
    .prepare(
      `SELECT u.id, u.name, u.pin_hash, u.can_login, r.name as role_name
       FROM users u JOIN roles r ON u.role_id = r.id
       WHERE u.id = ?`
    )
    .get(userId) as Record<string, unknown> | undefined;

  if (!user || !user.can_login) {
    return NextResponse.json({ error: 'User not found or disabled' }, { status: 404 });
  }

  if (!verifyPin(pin, String(user.pin_hash))) {
    return NextResponse.json({ error: 'Wrong PIN. Please try again.' }, { status: 401 });
  }

  db.prepare(
    'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(String(user.name), 'LOGIN', 'User', String(user.id), `Logged in as ${user.role_name}`, new Date().toISOString());

  const token = signSessionToken(String(user.id));
  const res = NextResponse.json({
    ok: true,
    token,
    user: { id: user.id, name: user.name, roleName: user.role_name },
  });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24,
  });
  return res;
}
