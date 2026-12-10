import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/rbac';
import { getDb } from '@/lib/db';

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export async function GET() {
  const auth = await requireAuth();
  if ('error' in auth) return auth.error;
  const db = getDb();

  const customers = db
    .prepare(
      `SELECT c.*, u.name as salesperson_name
       FROM customers c LEFT JOIN users u ON c.salesperson_id = u.id
       ORDER BY c.name`
    )
    .all();

  const warrantyClaims = db
    .prepare(
      `SELECT wc.*, c.name as customer_name, s.name as supplier_name, p.part_no, p.name as part_name
       FROM warranty_claims wc
       JOIN customers c ON wc.customer_id = c.id
       JOIN suppliers s ON wc.supplier_id = s.id
       JOIN parts p ON wc.part_id = p.id
       ORDER BY wc.created_at DESC`
    )
    .all();

  return NextResponse.json({ customers, warrantyClaims });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if ('error' in auth) return auth.error;
  const { user } = auth;
  const body = await req.json().catch(() => ({}));
  const db = getDb();

  if (body.action === 'create_customer') {
    const name = String(body.name || '').trim();
    const gstin = String(body.gstin || '').trim().toUpperCase();
    const city = String(body.city || '').trim();

    if (!name) return NextResponse.json({ error: 'Write the name' }, { status: 400 });
    if (gstin && !GSTIN_REGEX.test(gstin)) {
      return NextResponse.json({ error: 'GSTIN does not look right (15-char format required)' }, { status: 400 });
    }

    const id = `C_${Date.now()}`;
    const partyCode = `S${Math.floor(25100 + Math.random() * 899)}`;
    db.prepare(`
      INSERT INTO customers (
        id, party_code, name, customer_type, city, state, state_code, address, gstin,
        owner_whatsapp, credit_limit, credit_days, salesperson_id, transport, discounts_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, partyCode, name, String(body.customer_type || 'Dealer'), city || 'Ahmedabad',
      String(body.state || 'Gujarat'), String(body.state_code || '24'), String(body.address || city || 'Gujarat'),
      gstin, String(body.owner_whatsapp || ''), Number(body.credit_limit ?? 100000), Number(body.credit_days ?? 30),
      String(body.salesperson_id || user.id), String(body.transport || 'Own tempo'),
      JSON.stringify(body.discounts || { general: 15, FORCE: 15, JHI: 15, SC: 15, GULF: 15 })
    );

    db.prepare(
      'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(user.name, 'CUSTOMER_CREATED', 'Customer', partyCode, `Added customer ${name}`, new Date().toISOString());

    return NextResponse.json({ ok: true, id, partyCode });
  }

  if (body.action === 'warranty_transition') {
    const claimId = String(body.claim_id || '');
    const stage = String(body.stage || 'TO_SEND');
    const resolution = String(body.resolution || '');
    db.prepare('UPDATE warranty_claims SET stage = ?, resolution = COALESCE(NULLIF(?, ""), resolution) WHERE id = ?').run(
      stage, resolution, claimId
    );
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
