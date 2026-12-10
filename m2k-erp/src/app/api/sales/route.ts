import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, hasPerm } from '@/lib/rbac';
import { getDb } from '@/lib/db';

export async function GET() {
  const auth = await requireAuth();
  if ('error' in auth) return auth.error;
  const db = getDb();

  const orders = db
    .prepare(
      `SELECT so.*, c.name as customer_name, c.city as customer_city, u.name as salesperson_name
       FROM sales_orders so
       JOIN customers c ON so.customer_id = c.id
       JOIN users u ON so.salesperson_id = u.id
       ORDER BY so.created_at DESC`
    )
    .all();

  const challans = db
    .prepare(
      `SELECT ch.*, c.name as customer_name, c.city as customer_city
       FROM challans ch JOIN customers c ON ch.customer_id = c.id
       ORDER BY ch.created_at DESC`
    )
    .all();

  const challanItems = db
    .prepare(
      `SELECT ci.*, p.part_no, p.name as part_name, p.rack_code, p.rack_row, p.master_pack
       FROM challan_items ci JOIN parts p ON ci.part_id = p.id
       ORDER BY p.rack_code, p.rack_row`
    )
    .all();

  const invoices = db
    .prepare(
      `SELECT inv.*, c.name as customer_name, c.city as customer_city, c.gstin as customer_gstin, c.state_code as customer_state_code
       FROM invoices inv JOIN customers c ON inv.customer_id = c.id
       ORDER BY inv.invoice_date DESC, inv.id DESC`
    )
    .all();

  const customers = db.prepare('SELECT * FROM customers ORDER BY name').all();

  return NextResponse.json({ orders, challans, challanItems, invoices, customers });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if ('error' in auth) return auth.error;
  const { user } = auth;
  const body = await req.json().catch(() => ({}));
  const db = getDb();

  if (body.action === 'create_order') {
    if (!hasPerm(user, 'create_sales')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const customerId = String(body.customer_id || '');
    const docType = String(body.doc_type || 'SO'); // SO | QUOTE | COUNTER
    const items = Array.isArray(body.items) ? body.items : [];

    if (!customerId) return NextResponse.json({ error: 'Choose the party first' }, { status: 400 });
    if (items.length === 0) return NextResponse.json({ error: 'Add at least one part' }, { status: 400 });

    const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(customerId) as Record<string, unknown> | undefined;
    if (!customer) return NextResponse.json({ error: 'Customer not found' }, { status: 404 });

    let taxableTotal = 0;
    let gstTotal = 0;
    let grandTotal = 0;
    let costTotal = 0;
    let maxExtraDisc = 0;

    const preparedItems: Array<{
      partId: string;
      qty: number;
      mrp: number;
      discPct: number;
      gstPct: number;
      netRate: number;
      taxable: number;
      gstAmt: number;
      lineTotal: number;
      costAmt: number;
    }> = [];

    for (const item of items) {
      const qty = Math.floor(Number(item.qty || 0));
      if (qty <= 0) return NextResponse.json({ error: 'Enter quantity greater than 0 for all parts' }, { status: 400 });
      const part = db.prepare('SELECT * FROM parts WHERE id = ?').get(String(item.part_id)) as Record<string, unknown> | undefined;
      if (!part) return NextResponse.json({ error: 'Invalid part selected' }, { status: 400 });

      const mrp = Number(part.mrp);
      const discPct = Number(item.disc_pct ?? 0);
      if (discPct > maxExtraDisc) maxExtraDisc = discPct;

      const netRate = Number((mrp * (1 - discPct / 100)).toFixed(2));
      const lineTotal = Number((netRate * qty).toFixed(2));
      const gstPct = Number(part.gst_pct);
      const taxable = Number((lineTotal / (1 + gstPct / 100)).toFixed(2));
      const gstAmt = Number((lineTotal - taxable).toFixed(2));
      const costAmt = Number((Number(part.avg_cost) * qty).toFixed(2));

      taxableTotal += taxable;
      gstTotal += gstAmt;
      grandTotal += lineTotal;
      costTotal += costAmt;

      preparedItems.push({ partId: String(part.id), qty, mrp, discPct, gstPct, netRate, taxable, gstAmt, lineTotal, costAmt });
    }

    const pf = Number(body.pf_charge || 0);
    grandTotal = Math.round(grandTotal + pf);

    // Counter bill creates an immediate Series L invoice
    if (docType === 'COUNTER') {
      const invId = `inv_${Date.now()}`;
      const invNo = `L/26-27/${Math.floor(300 + Math.random() * 699)}`;
      const isIntra = String(customer.state_code) === '24';

      db.exec('BEGIN IMMEDIATE;');
      try {
        for (const pi of preparedItems) {
          const p = db.prepare('SELECT stock_good, part_no, rack_code, rack_row FROM parts WHERE id = ?').get(pi.partId) as Record<string, unknown>;
          if (Number(p.stock_good) < pi.qty) {
            db.exec('ROLLBACK;');
            return NextResponse.json({ error: `Insufficient stock for ${p.part_no}` }, { status: 400 });
          }
          const newBal = Number(p.stock_good) - pi.qty;
          db.prepare('UPDATE parts SET stock_good = ? WHERE id = ?').run(newBal, pi.partId);
          db.prepare(`
            INSERT INTO stock_movements (id, part_id, move_type, doc_no, rack_loc, qty_in, qty_out, balance_after, created_by, created_at)
            VALUES (?, ?, 'Sale', ?, ?, 0, ?, ?, ?, ?)
          `).run(`mv_${Date.now()}_${pi.partId}`, pi.partId, invNo, `${p.rack_code}-${p.rack_row}`, pi.qty, newBal, user.name, new Date().toISOString());
        }

        db.prepare(`
          INSERT INTO invoices (
            id, invoice_no, series, customer_id, salesperson_id, invoice_date, due_date,
            taxable_total, cgst_total, sgst_total, igst_total, pf_charge, round_off, grand_total,
            paid_amount, cost_total, dispatch_status, transport
          ) VALUES (?, ?, 'L', ?, ?, '2026-12-10', '2026-12-10', ?, ?, ?, ?, ?, 0, ?, ?, ?, 'DELIVERED', 'Counter')
        `).run(
          invId, invNo, customerId, user.id, Number(taxableTotal.toFixed(2)),
          isIntra ? Number((gstTotal / 2).toFixed(2)) : 0,
          isIntra ? Number((gstTotal / 2).toFixed(2)) : 0,
          isIntra ? 0 : Number(gstTotal.toFixed(2)),
          pf, grandTotal, grandTotal, Number(costTotal.toFixed(2))
        );

        for (const pi of preparedItems) {
          db.prepare(`
            INSERT INTO invoice_items (id, invoice_id, part_id, qty, mrp, disc_pct, gst_pct, taxable_amount, gst_amount, line_total, cost_amount)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(`ii_${Date.now()}_${pi.partId}`, invId, pi.partId, pi.qty, pi.mrp, pi.discPct, pi.gstPct, pi.taxable, pi.gstAmt, pi.lineTotal, pi.costAmt);
        }

        db.prepare(
          'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(user.name, 'COUNTER_BILL', 'Invoice', invNo, `Counter bill ₹${grandTotal}`, new Date().toISOString());

        db.exec('COMMIT;');
        return NextResponse.json({ ok: true, docNo: invNo, id: invId, kind: 'INVOICE' });
      } catch (e) {
        db.exec('ROLLBACK;');
        throw e;
      }
    }

    // Sales Order or Quotation
    const orderId = `${docType.toLowerCase()}_${Date.now()}`;
    const docNo =
      docType === 'QUOTE'
        ? `QT/26-27/${Math.floor(10 + Math.random() * 89).toString().padStart(4, '0')}`
        : `SO/26-27/${Math.floor(10 + Math.random() * 89).toString().padStart(4, '0')}`;

    const holdReasons: string[] = [];
    if (docType === 'SO' && user.roleName !== 'Admin') {
      if (Number(customer.overdue) > 0) holdReasons.push('Overdue bills pending');
      if (Number(customer.balance) + grandTotal > Number(customer.credit_limit) && Number(customer.credit_limit) > 0) {
        holdReasons.push('Credit limit crossed');
      }
      if (maxExtraDisc > user.maxDiscountPct && user.maxDiscountPct < 100) {
        holdReasons.push(`Discount ${maxExtraDisc}% exceeds ${user.maxDiscountPct}% limit`);
      }
    }
    const status = holdReasons.length > 0 ? 'WAITING_APPROVAL' : 'OPEN';

    db.exec('BEGIN IMMEDIATE;');
    try {
      db.prepare(`
        INSERT INTO sales_orders (id, doc_no, doc_type, customer_id, salesperson_id, status, hold_reason, transport, pf_charge, note, taxable_total, gst_total, grand_total, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        orderId, docNo, docType, customerId, user.id, status, holdReasons.join(' & '),
        String(body.transport || customer.transport), pf, String(body.note || ''),
        Number(taxableTotal.toFixed(2)), Number(gstTotal.toFixed(2)), grandTotal, new Date().toISOString()
      );

      for (const pi of preparedItems) {
        db.prepare(`
          INSERT INTO sales_order_items (id, order_id, part_id, qty, challaned_qty, mrp, disc_pct, gst_pct, net_rate, line_total)
          VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
        `).run(`soi_${Date.now()}_${pi.partId}`, orderId, pi.partId, pi.qty, pi.mrp, pi.discPct, pi.gstPct, pi.netRate, pi.lineTotal);
      }

      db.prepare(
        'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(user.name, `${docType}_CREATED`, 'SalesOrder', docNo, `${docNo} ₹${grandTotal} (${status})`, new Date().toISOString());

      db.exec('COMMIT;');
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    }

    return NextResponse.json({ ok: true, docNo, id: orderId, status, holdReason: holdReasons.join(' & ') });
  }

  if (body.action === 'pick_challan') {
    if (!hasPerm(user, 'manage_picking')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const challanId = String(body.challan_id || '');
    const picker = String(body.picker_name || 'Ramesh');
    const cartons = Math.max(1, Number(body.cartons || 1));

    db.prepare("UPDATE challans SET status = 'PICKED', picker_name = ?, cartons = ? WHERE id = ?").run(picker, cartons, challanId);
    db.prepare("UPDATE challan_items SET picked_qty = qty WHERE challan_id = ?").run(challanId);
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'convert_challan_invoice') {
    if (!hasPerm(user, 'edit_invoices')) return NextResponse.json({ error: 'Forbidden: Accountant or Admin required' }, { status: 403 });
    const challanId = String(body.challan_id || '');
    const challan = db.prepare('SELECT * FROM challans WHERE id = ?').get(challanId) as Record<string, unknown> | undefined;
    if (!challan || challan.status === 'INVOICED') {
      return NextResponse.json({ error: 'Challan not found or already invoiced' }, { status: 400 });
    }
    const items = db.prepare('SELECT * FROM challan_items WHERE challan_id = ?').all(challanId) as Array<Record<string, unknown>>;
    const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(String(challan.customer_id)) as Record<string, unknown>;

    const invId = `inv_${Date.now()}`;
    const invNo = `M/26-27/${Math.floor(2300 + Math.random() * 600)}`;
    let taxableTotal = 0;
    let gstTotal = 0;
    let grandTotal = 0;
    let costTotal = 0;

    db.exec('BEGIN IMMEDIATE;');
    try {
      for (const ci of items) {
        const qty = Number(ci.picked_qty || ci.qty);
        const p = db.prepare('SELECT * FROM parts WHERE id = ?').get(String(ci.part_id)) as Record<string, unknown>;
        if (Number(p.stock_good) < qty) {
          db.exec('ROLLBACK;');
          return NextResponse.json({ error: `Insufficient stock for ${p.part_no}` }, { status: 400 });
        }
        const netRate = Number(ci.mrp) * (1 - Number(ci.disc_pct) / 100);
        const lineTotal = netRate * qty;
        const taxable = lineTotal / (1 + Number(ci.gst_pct) / 100);
        const gstAmt = lineTotal - taxable;
        const costAmt = Number(p.avg_cost) * qty;

        taxableTotal += taxable;
        gstTotal += gstAmt;
        grandTotal += lineTotal;
        costTotal += costAmt;

        const newBal = Number(p.stock_good) - qty;
        db.prepare('UPDATE parts SET stock_good = ? WHERE id = ?').run(newBal, p.id);
        db.prepare(`
          INSERT INTO stock_movements (id, part_id, move_type, doc_no, rack_loc, qty_in, qty_out, balance_after, created_by, created_at)
          VALUES (?, ?, 'Sale', ?, ?, 0, ?, ?, ?, ?)
        `).run(`mv_${Date.now()}_${p.id}`, p.id, invNo, `${p.rack_code}-${p.rack_row}`, qty, newBal, user.name, new Date().toISOString());

        db.prepare(`
          INSERT INTO invoice_items (id, invoice_id, part_id, qty, mrp, disc_pct, gst_pct, taxable_amount, gst_amount, line_total, cost_amount)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(`ii_${Date.now()}_${p.id}`, invId, p.id, qty, ci.mrp, ci.disc_pct, ci.gst_pct, taxable, gstAmt, lineTotal, costAmt);
      }

      const isIntra = String(customer.state_code) === '24';
      const roundedGrand = Math.round(grandTotal);
      db.prepare(`
        INSERT INTO invoices (
          id, invoice_no, series, challan_id, customer_id, salesperson_id, invoice_date, due_date,
          taxable_total, cgst_total, sgst_total, igst_total, pf_charge, round_off, grand_total,
          paid_amount, cost_total, dispatch_status, transport, cartons
        ) VALUES (?, ?, 'M', ?, ?, ?, '2026-12-10', '2027-01-09', ?, ?, ?, ?, 0, ?, ?, 0, ?, 'LR_PENDING', ?, ?)
      `).run(
        invId, invNo, challanId, customer.id, customer.salesperson_id || user.id,
        Number(taxableTotal.toFixed(2)),
        isIntra ? Number((gstTotal / 2).toFixed(2)) : 0,
        isIntra ? Number((gstTotal / 2).toFixed(2)) : 0,
        isIntra ? 0 : Number(gstTotal.toFixed(2)),
        Number((roundedGrand - grandTotal).toFixed(2)),
        roundedGrand, Number(costTotal.toFixed(2)), customer.transport, challan.cartons
      );

      db.prepare("UPDATE challans SET status = 'INVOICED' WHERE id = ?").run(challanId);
      db.prepare('UPDATE customers SET balance = balance + ? WHERE id = ?').run(roundedGrand, customer.id);
      db.prepare(
        'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(user.name, 'INVOICE_CREATED', 'Invoice', invNo, `Converted challan ${challan.challan_no} to ${invNo} (₹${roundedGrand})`, new Date().toISOString());

      db.exec('COMMIT;');
      return NextResponse.json({ ok: true, invoiceNo: invNo });
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    }
  }

  if (body.action === 'generate_irn') {
    if (!hasPerm(user, 'manage_gst')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const invId = String(body.invoice_id || '');
    const irn = `IRN-M2K-${Date.now().toString().slice(-6)}`;
    const ack = `${Math.floor(10000000 + Math.random() * 89999999)}`;
    db.prepare('UPDATE invoices SET irn_no = ?, ack_no = ?, irn_locked = 1 WHERE id = ?').run(irn, ack, invId);
    db.prepare(
      'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(user.name, 'E_INVOICE_GENERATED', 'Invoice', invId, `Generated IRN ${irn} (Invoice locked)`, new Date().toISOString());
    return NextResponse.json({ ok: true, irn, ack });
  }

  if (body.action === 'update_lr') {
    const invId = String(body.invoice_id || '');
    const lrNo = String(body.lr_no || '').trim();
    const status = String(body.dispatch_status || 'ON_THE_WAY');
    if (status === 'ON_THE_WAY' && !lrNo) return NextResponse.json({ error: 'Enter LR number' }, { status: 400 });
    db.prepare('UPDATE invoices SET lr_no = COALESCE(NULLIF(?, ""), lr_no), dispatch_status = ? WHERE id = ?').run(lrNo, status, invId);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
