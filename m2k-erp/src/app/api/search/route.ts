import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, hasPerm } from '@/lib/rbac';
import { getDb } from '@/lib/db';

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if ('error' in auth) return auth.error;
  const { user } = auth;
  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  if (!q) return NextResponse.json({ parts: [], customers: [] });

  const db = getDb();
  const like = `%${q}%`;

  const parts = db
    .prepare(
      `SELECT p.id, p.part_no, p.name, p.mrp, p.stock_good, p.rack_code, p.rack_row, b.code as brand_code
       FROM parts p JOIN brands b ON p.brand_id = b.id
       WHERE p.is_active = 1 AND (p.part_no LIKE ? OR p.name LIKE ? OR p.oem_nos LIKE ? OR p.barcode LIKE ?)
       LIMIT 8`
    )
    .all(like, like, like, like);

  const canSeeCustomers = hasPerm(user, 'manage_customers') || hasPerm(user, 'view_financials');
  const customers = canSeeCustomers
    ? db
        .prepare(
          `SELECT id, party_code, name, city, balance, overdue
           FROM customers WHERE name LIKE ? OR city LIKE ? OR party_code LIKE ?
           LIMIT 6`
        )
        .all(like, like, like)
    : [];

  return NextResponse.json({ parts, customers });
}
