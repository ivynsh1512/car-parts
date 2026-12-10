import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, hasPerm } from '@/lib/rbac';
import { getDb } from '@/lib/db';

export async function GET() {
  const auth = await requireAuth();
  if ('error' in auth) return auth.error;
  const db = getDb();

  const suppliers = db.prepare('SELECT * FROM suppliers ORDER BY name').all();
  const bills = db
    .prepare(
      `SELECT pb.*, s.name as supplier_name, s.state_code as supplier_state_code
       FROM purchase_bills pb JOIN suppliers s ON pb.supplier_id = s.id
       ORDER BY pb.created_at DESC`
    )
    .all();

  const billItems = db
    .prepare(
      `SELECT pbi.*, p.part_no, p.name as part_name, p.rack_code, p.rack_row
       FROM purchase_bill_items pbi JOIN parts p ON pbi.part_id = p.id`
    )
    .all();

  const claims = db
    .prepare(
      `SELECT sc.*, s.name as supplier_name, p.part_no, p.name as part_name
       FROM supplier_claims sc
       JOIN suppliers s ON sc.supplier_id = s.id
       JOIN parts p ON sc.part_id = p.id
       ORDER BY sc.created_at DESC`
    )
    .all();

  const reorderParts = db
    .prepare(
      `SELECT p.id, p.part_no, p.name, p.stock_good, p.stock_transit, p.min_stock, p.max_stock,
              p.purchase_rate, p.company_disc_pct, p.supplier_id, s.name as supplier_name, b.code as brand_code
       FROM parts p
       JOIN brands b ON p.brand_id = b.id
       JOIN suppliers s ON p.supplier_id = s.id
       WHERE p.is_active = 1 AND p.stock_good <= p.min_stock
       ORDER BY (p.min_stock - p.stock_good) DESC`
    )
    .all();

  return NextResponse.json({ suppliers, bills, billItems, claims, reorderParts });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if ('error' in auth) return auth.error;
  const { user } = auth;
  const body = await req.json().catch(() => ({}));
  const db = getDb();

  if (body.action === 'create_purchase') {
    if (!hasPerm(user, 'manage_purchase')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const supplierId = String(body.supplier_id || '');
    const supplierBillNo = String(body.supplier_bill_no || '').trim();
    const items = Array.isArray(body.items) ? body.items : [];
    const discPct = Number(body.disc_pct ?? 30);

    if (!supplierBillNo) return NextResponse.json({ error: 'Enter the bill number' }, { status: 400 });
    if (!supplierId || items.length === 0) return NextResponse.json({ error: 'Select supplier and parts' }, { status: 400 });

    let taxableTotal = 0;
    let gstTotal = 0;

    const prepared: Array<{ partId: string; qty: number; rate: number; gstPct: number; netRate: number }> = [];
    for (const item of items) {
      const qty = Math.floor(Number(item.qty || 0));
      if (qty <= 0) return NextResponse.json({ error: 'Quantity must be > 0' }, { status: 400 });
      const p = db.prepare('SELECT * FROM parts WHERE id = ?').get(String(item.part_id)) as Record<string, unknown> | undefined;
      if (!p) return NextResponse.json({ error: 'Invalid part' }, { status: 400 });
      const rate = Number(item.rate ?? p.purchase_rate);
      const netRate = Number((rate * (1 - discPct / 100)).toFixed(2));
      const lineTaxable = netRate * qty;
      const gstPct = Number(p.gst_pct);
      taxableTotal += lineTaxable;
      gstTotal += lineTaxable * (gstPct / 100);
      prepared.push({ partId: String(p.id), qty, rate, gstPct, netRate });
    }

    const grandTotal = Math.round(taxableTotal + gstTotal);
    const billId = `pb_${Date.now()}`;
    const ourNo = `PB/26-27/${Math.floor(100 + Math.random() * 899)}`;

    db.exec('BEGIN IMMEDIATE;');
    try {
      db.prepare(`
        INSERT INTO purchase_bills (id, our_no, supplier_bill_no, supplier_id, bill_date, due_date, transport, lr_no, disc_pct, taxable_total, gst_total, grand_total, status, created_at)
        VALUES (?, ?, ?, ?, '2026-12-10', '2027-01-09', ?, ?, ?, ?, ?, ?, 'IN_TRANSIT', ?)
      `).run(
        billId, ourNo, supplierBillNo, supplierId, String(body.transport || 'Patel Roadways'),
        String(body.lr_no || ''), discPct, Number(taxableTotal.toFixed(2)), Number(gstTotal.toFixed(2)), grandTotal, new Date().toISOString()
      );

      for (const pi of prepared) {
        db.prepare(`
          INSERT INTO purchase_bill_items (id, bill_id, part_id, qty, received_good, claim_qty, rate, disc_pct, gst_pct, net_rate, landed_cost)
          VALUES (?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?)
        `).run(`pbi_${Date.now()}_${pi.partId}`, billId, pi.partId, pi.qty, pi.rate, discPct, pi.gstPct, pi.netRate, pi.netRate);

        db.prepare('UPDATE parts SET stock_transit = stock_transit + ? WHERE id = ?').run(pi.qty, pi.partId);
      }

      db.prepare('UPDATE suppliers SET balance = balance + ? WHERE id = ?').run(grandTotal, supplierId);
      db.prepare(
        'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(user.name, 'PURCHASE_ENTRY', 'PurchaseBill', ourNo, `Entered bill ${supplierBillNo} ₹${grandTotal} (In transit)`, new Date().toISOString());

      db.exec('COMMIT;');
      return NextResponse.json({ ok: true, ourNo, billId });
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    }
  }

  if (body.action === 'inward_grn') {
    if (!hasPerm(user, 'manage_purchase') && !hasPerm(user, 'manage_stock')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const billId = String(body.bill_id || '');
    const freight = Math.max(0, Number(body.freight_cost || 0));
    const receivedMap = (body.received || {}) as Record<string, number>;

    const bill = db.prepare('SELECT * FROM purchase_bills WHERE id = ?').get(billId) as Record<string, unknown> | undefined;
    if (!bill || bill.status === 'INWARD_DONE') {
      return NextResponse.json({ error: 'Bill not found or already inwarded' }, { status: 400 });
    }

    const items = db.prepare('SELECT * FROM purchase_bill_items WHERE bill_id = ?').all(billId) as Array<Record<string, unknown>>;
    const totalLineVal = items.reduce((s, it) => s + Number(it.net_rate) * Number(it.qty), 0) || 1;

    db.exec('BEGIN IMMEDIATE;');
    try {
      for (const it of items) {
        const billedQty = Number(it.qty);
        const goodQty = Math.min(billedQty, Math.max(0, Math.floor(Number(receivedMap[String(it.id)] ?? billedQty))));
        const claimQty = billedQty - goodQty;

        // Allocate freight by value for true landed cost
        const lineVal = Number(it.net_rate) * billedQty;
        const allocatedFreightPerPc = goodQty > 0 ? (freight * (lineVal / totalLineVal)) / goodQty : 0;
        const landedCost = Number((Number(it.net_rate) + allocatedFreightPerPc).toFixed(2));

        db.prepare('UPDATE purchase_bill_items SET received_good = ?, claim_qty = ?, landed_cost = ? WHERE id = ?').run(
          goodQty, claimQty, landedCost, it.id
        );

        const part = db.prepare('SELECT * FROM parts WHERE id = ?').get(String(it.part_id)) as Record<string, unknown>;
        const newGood = Number(part.stock_good) + goodQty;
        const newTransit = Math.max(0, Number(part.stock_transit) - billedQty);
        const newClaim = Number(part.stock_claim) + claimQty;
        const prevVal = Number(part.stock_good) * Number(part.avg_cost);
        const newAvg = newGood > 0 ? Number(((prevVal + goodQty * landedCost) / newGood).toFixed(2)) : landedCost;

        db.prepare('UPDATE parts SET stock_good = ?, stock_transit = ?, stock_claim = ?, avg_cost = ?, last_cost = ? WHERE id = ?').run(
          newGood, newTransit, newClaim, newAvg, landedCost, part.id
        );

        if (goodQty > 0) {
          db.prepare(`
            INSERT INTO stock_movements (id, part_id, move_type, doc_no, rack_loc, qty_in, qty_out, balance_after, created_by, created_at)
            VALUES (?, ?, 'Inward', ?, ?, ?, 0, ?, ?, ?)
          `).run(`mv_${Date.now()}_${part.id}`, part.id, `GRN-${bill.our_no}`, `${part.rack_code}-${part.rack_row}`, goodQty, newGood, user.name, new Date().toISOString());
        }

        if (claimQty > 0) {
          const clmNo = `CLM/26-27/${Math.floor(100 + Math.random() * 899)}`;
          db.prepare(`
            INSERT INTO supplier_claims (id, claim_no, bill_id, supplier_id, part_id, qty, reason, value_amount, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'Short/damaged on inward GRN', ?, 'PENDING', ?)
          `).run(`clm_${Date.now()}_${part.id}`, clmNo, billId, bill.supplier_id, part.id, claimQty, Number((claimQty * Number(it.net_rate)).toFixed(2)), new Date().toISOString());
        }
      }

      db.prepare("UPDATE purchase_bills SET status = 'INWARD_DONE', freight_cost = ? WHERE id = ?").run(freight, billId);
      db.prepare(
        'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(user.name, 'GRN_INWARD', 'PurchaseBill', String(bill.our_no), `Inwarded ${bill.our_no} (Freight ₹${freight})`, new Date().toISOString());

      db.exec('COMMIT;');
      return NextResponse.json({ ok: true });
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    }
  }

  if (body.action === 'settle_claim') {
    const claimId = String(body.claim_id || '');
    const claim = db.prepare('SELECT * FROM supplier_claims WHERE id = ?').get(claimId) as Record<string, unknown> | undefined;
    if (!claim || claim.status === 'SETTLED') return NextResponse.json({ error: 'Invalid claim' }, { status: 400 });

    db.exec('BEGIN IMMEDIATE;');
    try {
      db.prepare("UPDATE supplier_claims SET status = 'SETTLED' WHERE id = ?").run(claimId);
      db.prepare('UPDATE parts SET stock_good = stock_good + ?, stock_claim = MAX(0, stock_claim - ?) WHERE id = ?').run(
        claim.qty, claim.qty, claim.part_id
      );
      db.exec('COMMIT;');
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
