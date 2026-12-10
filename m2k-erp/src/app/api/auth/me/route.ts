import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { ensureSeeded } from '@/lib/seed';

export async function GET() {
  ensureSeeded();
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  const db = getDb();
  const company = db
    .prepare('SELECT name, tagline, city, state, state_code, gstin FROM company_settings WHERE id = 1')
    .get();

  const approvalsCount =
    user.roleName === 'Admin'
      ? Number(
          (
            db.prepare("SELECT COUNT(*) as c FROM sales_orders WHERE status = 'WAITING_APPROVAL'").get() as {
              c: number;
            }
          ).c
        ) +
        Number(
          (
            db.prepare("SELECT COUNT(*) as c FROM stock_adjustments WHERE status = 'WAITING_APPROVAL'").get() as {
              c: number;
            }
          ).c
        )
      : 0;

  return NextResponse.json({ user, company, approvalsCount });
}
