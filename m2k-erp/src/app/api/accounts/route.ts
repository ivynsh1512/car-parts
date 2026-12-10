import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, hasPerm } from '@/lib/rbac';
import { getDb } from '@/lib/db';

export async function GET() {
  const auth = await requireAuth();
  if ('error' in auth) return auth.error;
  const { user } = auth;
  const db = getDb();

  const settings = db.prepare('SELECT * FROM company_settings WHERE id = 1').get() as Record<string, unknown>;
  const vouchers = hasPerm(user, 'view_financials')
    ? db.prepare('SELECT * FROM vouchers ORDER BY voucher_date DESC, id DESC').all()
    : [];

  const invAgg = db
    .prepare(
      `SELECT COALESCE(SUM(taxable_total), 0) as sales, COALESCE(SUM(cgst_total), 0) as cgst,
              COALESCE(SUM(sgst_total), 0) as sgst, COALESCE(SUM(igst_total), 0) as igst,
              COALESCE(SUM(cost_total), 0) as cogs
       FROM invoices WHERE status = 'ACTIVE'`
    )
    .get() as Record<string, number>;

  const pbAgg = db
    .prepare(`SELECT COALESCE(SUM(taxable_total), 0) as purch, COALESCE(SUM(gst_total), 0) as itc FROM purchase_bills`)
    .get() as Record<string, number>;

  const expAgg = db
    .prepare(`SELECT COALESCE(SUM(amount), 0) as exp FROM vouchers WHERE voucher_type = 'EX'`)
    .get() as { exp: number };

  const custBal = db.prepare('SELECT COALESCE(SUM(balance), 0) as tot FROM customers').get() as { tot: number };
  const supBal = db.prepare('SELECT COALESCE(SUM(balance), 0) as tot FROM suppliers').get() as { tot: number };
  const stockVal = db.prepare('SELECT COALESCE(SUM(stock_good * avg_cost), 0) as val FROM parts WHERE is_active = 1').get() as {
    val: number;
  };

  // Approvals (Admin)
  const pendingOrders =
    user.roleName === 'Admin'
      ? db
          .prepare(
            `SELECT so.*, c.name as customer_name, u.name as salesperson_name
             FROM sales_orders so JOIN customers c ON so.customer_id = c.id JOIN users u ON so.salesperson_id = u.id
             WHERE so.status = 'WAITING_APPROVAL'`
          )
          .all()
      : [];

  const pendingAdjustments =
    user.roleName === 'Admin'
      ? db
          .prepare(
            `SELECT a.*, p.part_no, p.name as part_name
             FROM stock_adjustments a JOIN parts p ON a.part_id = p.id
             WHERE a.status = 'WAITING_APPROVAL'`
          )
          .all()
      : [];

  const team =
    user.roleName === 'Admin'
      ? db
          .prepare(
            `SELECT u.id, u.name, u.username, u.monthly_target, u.can_login, u.avatar_color, r.name as role_name, r.max_discount_pct
             FROM users u JOIN roles r ON u.role_id = r.id ORDER BY u.id`
          )
          .all()
      : [];

  const auditLogs =
    user.roleName === 'Admin'
      ? db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100').all()
      : [];

  return NextResponse.json({
    settings,
    vouchers,
    gstSummary: {
      outwardTaxable: Math.round(invAgg.sales * 100) / 100,
      outwardGst: Math.round((invAgg.cgst + invAgg.sgst + invAgg.igst) * 100) / 100,
      inwardTaxable: Math.round(pbAgg.purch * 100) / 100,
      inwardItc: Math.round(pbAgg.itc * 100) / 100,
      netPayable: Math.round((invAgg.cgst + invAgg.sgst + invAgg.igst - pbAgg.itc) * 100) / 100,
    },
    statements: {
      sales: Math.round(invAgg.sales),
      cogs: Math.round(invAgg.cogs),
      expenses: Math.round(expAgg.exp),
      netProfit: Math.round(invAgg.sales - invAgg.cogs - expAgg.exp),
      receivables: Math.round(custBal.tot),
      payables: Math.round(supBal.tot),
      inventoryValue: Math.round(stockVal.val),
      cashBalance: 83151,
      bobCcBalance: 1464849,
      bobCurrentBalance: 940338,
    },
    approvals: { pendingOrders, pendingAdjustments },
    team,
    auditLogs,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if ('error' in auth) return auth.error;
  const { user } = auth;
  const body = await req.json().catch(() => ({}));
  const db = getDb();

  if (body.action === 'create_voucher') {
    if (!hasPerm(user, 'manage_accounts')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const vType = String(body.voucher_type || 'RC');
    const amount = Number(body.amount || 0);
    const account = String(body.account_name || 'Bank of Baroda CC A/c');
    const toAccount = String(body.to_account || '');
    const party = String(body.party_name || '').trim();
    const vDate = String(body.voucher_date || '2026-12-10');

    const settings = db.prepare('SELECT books_locked_until FROM company_settings WHERE id = 1').get() as {
      books_locked_until: string;
    };
    if (settings.books_locked_until && vDate <= settings.books_locked_until) {
      return NextResponse.json(
        { error: `Books are locked up to ${settings.books_locked_until}. Cannot post backdated voucher.` },
        { status: 400 }
      );
    }

    if (amount <= 0) return NextResponse.json({ error: 'Enter the amount' }, { status: 400 });
    if (vType === 'CT' && account === toAccount) {
      return NextResponse.json({ error: 'Choose two different accounts' }, { status: 400 });
    }
    if (!party && vType !== 'CT') return NextResponse.json({ error: 'Enter party or expense head' }, { status: 400 });

    const vNo = `${vType}/26-27/${Math.floor(500 + Math.random() * 499)}`;
    db.prepare(`
      INSERT INTO vouchers (id, voucher_no, voucher_type, voucher_date, party_name, account_name, to_account, amount, ref_no, note, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      `v_${Date.now()}`, vNo, vType, vDate, vType === 'CT' ? `Transfer to ${toAccount}` : party,
      account, toAccount, amount, String(body.ref_no || ''), String(body.note || ''), user.name
    );

    db.prepare(
      'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(user.name, 'VOUCHER_POSTED', 'Voucher', vNo, `${vType} ₹${amount} (${account})`, new Date().toISOString());

    return NextResponse.json({ ok: true, voucherNo: vNo });
  }

  if (body.action === 'reconcile_voucher') {
    if (!hasPerm(user, 'manage_accounts')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    db.prepare('UPDATE vouchers SET reconciled = 1 WHERE id = ?').run(String(body.id));
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'decide_approval') {
    if (!hasPerm(user, 'approve_orders')) return NextResponse.json({ error: 'Forbidden: Admin required' }, { status: 403 });
    const kind = String(body.kind); // order | adjustment
    const id = String(body.id);
    const decision = String(body.decision); // APPROVE | REJECT

    if (kind === 'order') {
      const nextStatus = decision === 'APPROVE' ? 'OPEN' : 'REJECTED';
      db.prepare('UPDATE sales_orders SET status = ? WHERE id = ?').run(nextStatus, id);
      db.prepare(
        'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(user.name, `ORDER_${decision}D`, 'SalesOrder', id, `Admin ${decision.toLowerCase()}d sales order`, new Date().toISOString());
      return NextResponse.json({ ok: true });
    }

    if (kind === 'adjustment') {
      const adj = db.prepare('SELECT * FROM stock_adjustments WHERE id = ?').get(id) as Record<string, unknown> | undefined;
      if (!adj) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      if (decision === 'APPROVE') {
        const part = db.prepare('SELECT * FROM parts WHERE id = ?').get(String(adj.part_id)) as Record<string, unknown>;
        const newGood = Math.max(0, Number(part.stock_good) - Number(adj.qty));
        db.exec('BEGIN IMMEDIATE;');
        try {
          db.prepare("UPDATE stock_adjustments SET status = 'POSTED' WHERE id = ?").run(id);
          db.prepare('UPDATE parts SET stock_good = ? WHERE id = ?').run(newGood, part.id);
          db.prepare(`
            INSERT INTO stock_movements (id, part_id, move_type, doc_no, rack_loc, qty_in, qty_out, balance_after, created_by, created_at)
            VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
          `).run(`mv_${Date.now()}`, part.id, adj.adj_type, adj.adj_no, `${part.rack_code}-${part.rack_row}`, adj.qty, newGood, user.name, new Date().toISOString());
          db.exec('COMMIT;');
        } catch (e) {
          db.exec('ROLLBACK;');
          throw e;
        }
      } else {
        db.prepare("UPDATE stock_adjustments SET status = 'REJECTED' WHERE id = ?").run(id);
      }
      return NextResponse.json({ ok: true });
    }
  }

  if (body.action === 'update_settings') {
    if (!hasPerm(user, 'manage_admin')) return NextResponse.json({ error: 'Forbidden: Admin required' }, { status: 403 });
    db.prepare(`
      UPDATE company_settings
      SET phone = ?, email = ?, dead_stock_days = ?, slow_stock_days = ?, min_margin_pct = ?,
          overdue_hold_days = ?, damage_approval_limit = ?, po_approval_limit = ?, books_locked_until = ?
      WHERE id = 1
    `).run(
      String(body.phone || '9825962000, 9925140829'),
      String(body.email || 'm2kspares@gmail.com'),
      Number(body.dead_stock_days ?? 90),
      Number(body.slow_stock_days ?? 45),
      Number(body.min_margin_pct ?? 5),
      Number(body.overdue_hold_days ?? 15),
      Number(body.damage_approval_limit ?? 5000),
      Number(body.po_approval_limit ?? 200000),
      String(body.books_locked_until ?? '')
    );
    db.prepare(
      'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(user.name, 'SETTINGS_UPDATED', 'Company', '1', 'Updated company rules / book lock', new Date().toISOString());
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
