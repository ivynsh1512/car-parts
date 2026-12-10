import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, hasPerm } from '@/lib/rbac';
import { getDb } from '@/lib/db';

export async function GET() {
  const auth = await requireAuth();
  if ('error' in auth) return auth.error;
  const { user } = auth;
  const db = getDb();

  const showCost = hasPerm(user, 'view_cost');
  const racks = db.prepare('SELECT * FROM racks ORDER BY code').all();
  const parts = db
    .prepare(
      `SELECT p.id, p.part_no, p.name, p.rack_code, p.rack_row, p.stock_good, p.stock_reserved,
              p.stock_transit, p.stock_damaged, p.stock_claim, p.min_stock, p.max_stock,
              p.avg_cost, b.code as brand_code
       FROM parts p JOIN brands b ON p.brand_id = b.id
       WHERE p.is_active = 1 ORDER BY p.rack_code, p.part_no`
    )
    .all() as Array<Record<string, unknown>>;

  const movements = db
    .prepare(
      `SELECT m.*, p.part_no, p.name as part_name
       FROM stock_movements m JOIN parts p ON m.part_id = p.id
       ORDER BY m.created_at DESC LIMIT 100`
    )
    .all();

  const adjustments = db
    .prepare(
      `SELECT a.*, p.part_no, p.name as part_name
       FROM stock_adjustments a JOIN parts p ON a.part_id = p.id
       ORDER BY a.created_at DESC`
    )
    .all();

  return NextResponse.json({
    racks,
    parts: parts.map((p) => ({
      ...p,
      avg_cost: showCost ? p.avg_cost : null,
      stock_value: showCost ? Math.round(Number(p.stock_good) * Number(p.avg_cost)) : null,
    })),
    movements,
    adjustments,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('manage_stock');
  if ('error' in auth) return auth.error;
  const { user } = auth;
  const body = await req.json().catch(() => ({}));
  const db = getDb();

  if (body.action === 'move_rack') {
    const partId = String(body.part_id || '');
    const rackCode = String(body.rack_code || '');
    const rackRow = Number(body.rack_row || 1);
    if (!partId || !rackCode) {
      return NextResponse.json({ error: 'Part and destination rack required' }, { status: 400 });
    }
    db.prepare('UPDATE parts SET rack_code = ?, rack_row = ? WHERE id = ?').run(rackCode, rackRow, partId);
    db.prepare(
      'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(user.name, 'RACK_MOVED', 'Part', partId, `Moved to Rack ${rackCode}, Row ${rackRow}`, new Date().toISOString());
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'adjustment') {
    const partId = String(body.part_id || '');
    const adjType = String(body.adj_type || 'STOCK_LESS');
    const qty = Math.floor(Number(body.qty || 0));
    const reason = String(body.reason || '').trim();

    // Fixed validation ordering bug observed in reference app: validate qty > 0 BEFORE reason!
    if (!partId) return NextResponse.json({ error: 'Select a part' }, { status: 400 });
    if (qty <= 0) return NextResponse.json({ error: 'Quantity must be greater than zero' }, { status: 400 });
    if (!reason) return NextResponse.json({ error: 'Write the reason' }, { status: 400 });

    const part = db.prepare('SELECT * FROM parts WHERE id = ?').get(partId) as Record<string, unknown> | undefined;
    if (!part) return NextResponse.json({ error: 'Part not found' }, { status: 404 });

    if ((adjType === 'STOCK_LESS' || adjType === 'MARK_DAMAGED') && Number(part.stock_good) < qty) {
      return NextResponse.json({ error: `Insufficient good stock (available: ${part.stock_good})` }, { status: 400 });
    }

    const valueAmount = Number((qty * Number(part.avg_cost)).toFixed(2));
    const settings = db.prepare('SELECT damage_approval_limit FROM company_settings WHERE id = 1').get() as {
      damage_approval_limit: number;
    };

    const needsApproval =
      user.roleName !== 'Admin' && (adjType === 'STOCK_LESS' || valueAmount > settings.damage_approval_limit);
    const status = needsApproval ? 'WAITING_APPROVAL' : 'POSTED';
    const adjId = `adj_${Date.now()}`;
    const adjNo = `ADJ/26-27/${Math.floor(100 + Math.random() * 900)}`;

    db.exec('BEGIN IMMEDIATE;');
    try {
      db.prepare(`
        INSERT INTO stock_adjustments (id, adj_no, part_id, adj_type, qty, reason, value_amount, status, created_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(adjId, adjNo, partId, adjType, qty, reason, valueAmount, status, user.name, new Date().toISOString());

      if (status === 'POSTED') {
        let newGood = Number(part.stock_good);
        let newDmg = Number(part.stock_damaged);
        if (adjType === 'STOCK_LESS') newGood -= qty;
        else if (adjType === 'STOCK_MORE') newGood += qty;
        else if (adjType === 'MARK_DAMAGED') {
          newGood -= qty;
          newDmg += qty;
        } else if (adjType === 'DAMAGED_TO_GOOD') {
          newDmg = Math.max(0, newDmg - qty);
          newGood += qty;
        } else if (adjType === 'SCRAP_DAMAGED') {
          newDmg = Math.max(0, newDmg - qty);
        }

        db.prepare('UPDATE parts SET stock_good = ?, stock_damaged = ? WHERE id = ?').run(newGood, newDmg, partId);
        db.prepare(`
          INSERT INTO stock_movements (id, part_id, move_type, doc_no, rack_loc, qty_in, qty_out, balance_after, created_by, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          `mv_${Date.now()}`,
          partId,
          adjType,
          adjNo,
          `${part.rack_code}-${part.rack_row}`,
          adjType === 'STOCK_MORE' || adjType === 'DAMAGED_TO_GOOD' ? qty : 0,
          adjType === 'STOCK_LESS' || adjType === 'MARK_DAMAGED' ? qty : 0,
          newGood,
          user.name,
          new Date().toISOString()
        );
      }

      db.prepare(
        'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(user.name, 'STOCK_ADJUSTMENT', 'StockAdjustment', adjNo, `${adjType} ${qty} pcs (${status})`, new Date().toISOString());

      db.exec('COMMIT;');
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    }

    return NextResponse.json({ ok: true, adjNo, status });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
