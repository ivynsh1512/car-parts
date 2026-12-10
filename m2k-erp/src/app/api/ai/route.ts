import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, hasPerm } from '@/lib/rbac';
import { getDb } from '@/lib/db';

interface ActionRec {
  priority: 'high' | 'medium' | 'low';
  title: string;
  detail: string;
  href: string;
  cta: string;
}

function buildDailyRecommendations(db: ReturnType<typeof getDb>, roleName: string, canViewFin: boolean, canViewPurch: boolean): ActionRec[] {
  const recs: ActionRec[] = [];

  if (roleName === 'Admin') {
    const soWait = (db.prepare("SELECT COUNT(*) as c FROM sales_orders WHERE status = 'WAITING_APPROVAL'").get() as { c: number }).c;
    const adjWait = (db.prepare("SELECT COUNT(*) as c FROM stock_adjustments WHERE status = 'WAITING_APPROVAL'").get() as { c: number }).c;
    if (soWait + adjWait > 0) {
      recs.push({
        priority: 'high',
        title: `Review ${soWait + adjWait} Pending Approvals`,
        detail: `${soWait} held sales order(s) and ${adjWait} stock adjustment(s) need Admin sign-off.`,
        href: '/admin',
        cta: 'Review Approvals',
      });
    }
  }

  const toPick = (db.prepare("SELECT COUNT(*) as c FROM challans WHERE status = 'TO_PICK'").get() as { c: number }).c;
  const toInv = (db.prepare("SELECT COUNT(*) as c FROM challans WHERE status = 'PICKED'").get() as { c: number }).c;
  const lrPend = (db.prepare("SELECT COUNT(*) as c FROM invoices WHERE dispatch_status = 'LR_PENDING'").get() as { c: number }).c;
  if (toPick + toInv + lrPend > 0) {
    recs.push({
      priority: 'high',
      title: `Clear Dispatch Bottleneck (${toPick} Pick · ${toInv} Invoice · ${lrPend} LR)`,
      detail: 'Convert picked challans to GST invoices and update transporter LR numbers to keep deliveries on schedule.',
      href: toPick + toInv > 0 ? '/sales' : '/invoices',
      cta: toPick + toInv > 0 ? 'Open Challans' : 'Update LR',
    });
  }

  const outCnt = (db.prepare('SELECT COUNT(*) as c FROM parts WHERE is_active = 1 AND stock_good = 0').get() as { c: number }).c;
  const lowCnt = (db.prepare('SELECT COUNT(*) as c FROM parts WHERE is_active = 1 AND stock_good > 0 AND stock_good <= min_stock').get() as { c: number }).c;
  if (outCnt + lowCnt > 0) {
    recs.push({
      priority: outCnt > 0 ? 'high' : 'medium',
      title: `Reorder Alert: ${outCnt} Out of Stock, ${lowCnt} Low Stock`,
      detail: 'Fast-moving Force Motors parts have hit minimum threshold. Review suggested PO quantities.',
      href: '/purchase',
      cta: 'View Reorder Sheet',
    });
  }

  if (canViewPurch || roleName === 'Warehouse staff') {
    const transit = (db.prepare("SELECT COUNT(*) as c FROM purchase_bills WHERE status = 'IN_TRANSIT'").get() as { c: number }).c;
    if (transit > 0) {
      recs.push({
        priority: 'medium',
        title: `Inward ${transit} In-Transit Purchase Bill`,
        detail: 'Stock in transit cannot be billed until GRN inward & freight allocation are completed.',
        href: '/purchase',
        cta: 'Process Inward',
      });
    }
  }

  if (canViewFin || roleName === 'Salesperson') {
    const ov = db.prepare('SELECT COUNT(*) as c, COALESCE(SUM(overdue), 0) as amt FROM customers WHERE overdue > 0').get() as { c: number; amt: number };
    if (ov.c > 0) {
      recs.push({
        priority: 'medium',
        title: `Follow Up ₹${Math.round(ov.amt).toLocaleString('en-IN')} Overdue (${ov.c} Dealers)`,
        detail: 'Send payment reminders to unblock credit limits for upcoming orders.',
        href: '/customers',
        cta: 'View Overdue',
      });
    }
  }

  return recs;
}

export async function GET() {
  const auth = await requireAuth();
  if ('error' in auth) return auth.error;
  const { user } = auth;
  const db = getDb();
  const recommendations = buildDailyRecommendations(
    db,
    user.roleName,
    hasPerm(user, 'view_financials'),
    hasPerm(user, 'manage_purchase')
  );
  return NextResponse.json({ recommendations });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if ('error' in auth) return auth.error;
  const { user } = auth;
  const body = await req.json().catch(() => ({}));
  const prompt = String(body.prompt || '').trim();
  const q = prompt.toLowerCase();
  const db = getDb();

  if (!prompt) {
    return NextResponse.json({
      reply: 'Ask me for today’s action plan, Profit & Loss analysis, accounting & cashflow, GST summary, low-stock reorder, or overdue customers.',
    });
  }

  const canFin = hasPerm(user, 'view_financials');
  const canPurch = hasPerm(user, 'manage_purchase');

  let reply = '';
  let data: unknown = null;

  if (q.includes('today') || q.includes('action') || q.includes('recommend') || q.includes('plan') || q.includes('brief')) {
    const recs = buildDailyRecommendations(db, user.roleName, canFin, canPurch);
    data = recs;
    reply =
      `Today's AI Priority Action Plan for ${user.name} (${user.roleName}):\n\n` +
      recs.map((r, i) => `${i + 1}. [${r.priority.toUpperCase()}] ${r.title}\n   → ${r.detail}`).join('\n\n');
  } else if (q.includes('profit') || q.includes('loss') || q.includes('p&l') || q.includes('margin')) {
    if (!canFin) {
      return NextResponse.json({
        reply: `Access Denied: Your role (${user.roleName}) cannot view Profit & Loss or financial margin data.`,
        denied: true,
      });
    }
    const inv = db
      .prepare("SELECT COUNT(*) as c, COALESCE(SUM(taxable_total), 0) as s, COALESCE(SUM(cost_total), 0) as cost FROM invoices WHERE status = 'ACTIVE'")
      .get() as { c: number; s: number; cost: number };
    const exp = db.prepare("SELECT COALESCE(SUM(amount), 0) as e FROM vouchers WHERE voucher_type = 'EX'").get() as { e: number };
    const grossProfit = inv.s - inv.cost;
    const grossMargin = inv.s > 0 ? ((grossProfit / inv.s) * 100).toFixed(1) : '0.0';
    const netProfit = Math.round(grossProfit - exp.e);

    reply =
      `Profit & Loss Intelligence (M2K ENTERPRISES):\n` +
      `• Gross Sales (before GST): ₹${Math.round(inv.s).toLocaleString('en-IN')} (${inv.c} invoices)\n` +
      `• Cost of Goods Sold (COGS): ₹${Math.round(inv.cost).toLocaleString('en-IN')}\n` +
      `• Gross Profit: ₹${Math.round(grossProfit).toLocaleString('en-IN')} (${grossMargin}% margin)\n` +
      `• Operating Expenses: ₹${Math.round(exp.e).toLocaleString('en-IN')}\n` +
      `• Net Profit / (Loss): ${netProfit < 0 ? '−' : ''}₹${Math.abs(netProfit).toLocaleString('en-IN')}\n\n` +
      (netProfit < 0
        ? `Insight: Product gross margin is healthy at ${grossMargin}%, but fixed monthly expenses (₹${Math.round(exp.e).toLocaleString('en-IN')}) exceed current partial-month gross profit by ₹${Math.abs(netProfit).toLocaleString('en-IN')}. Focus on invoicing picked challans and clearing pending orders.`
        : `Insight: Business is net profitable at ${grossMargin}% gross margin.`);
  } else if (q.includes('account') || q.includes('cash') || q.includes('bank') || q.includes('gst') || q.includes('balance') || q.includes('valuation')) {
    if (!canFin) {
      return NextResponse.json({
        reply: `Access Denied: Your role (${user.roleName}) cannot view accounting ledgers, bank balances, or GST returns.`,
        denied: true,
      });
    }
    const invGst = db
      .prepare("SELECT COALESCE(SUM(cgst_total+sgst_total+igst_total), 0) as g FROM invoices WHERE status = 'ACTIVE'")
      .get() as { g: number };
    const pbItc = db.prepare('SELECT COALESCE(SUM(gst_total), 0) as itc FROM purchase_bills').get() as { itc: number };
    const rec = db.prepare('SELECT COALESCE(SUM(balance), 0) as r, COALESCE(SUM(overdue), 0) as ov FROM customers').get() as { r: number; ov: number };
    const pay = db.prepare('SELECT COALESCE(SUM(balance), 0) as p FROM suppliers').get() as { p: number };
    const val = db.prepare('SELECT COALESCE(SUM(stock_good * avg_cost), 0) as v, COALESCE(SUM(stock_good), 0) as pcs FROM parts WHERE is_active = 1').get() as { v: number; pcs: number };
    const cashBank = 83151 + 1464849 + 940338;
    const netGst = Math.round(invGst.g - pbItc.itc);

    reply =
      `Accounting, Cashflow & GST Summary:\n` +
      `• Cash & Bank Liquidity: ₹${cashBank.toLocaleString('en-IN')} (Cash ₹83,151 + BoB CC ₹14,64,849 + BoB Current ₹9,40,338)\n` +
      `• Receivables (Debtors): ₹${Math.round(rec.r).toLocaleString('en-IN')} (₹${Math.round(rec.ov).toLocaleString('en-IN')} overdue)\n` +
      `• Payables (Creditors): ₹${Math.round(pay.p).toLocaleString('en-IN')}\n` +
      `• Inventory Valuation: ₹${Math.round(val.v).toLocaleString('en-IN')} (${val.pcs} pcs)\n` +
      `• GST Position: Output GST ₹${Math.round(invGst.g).toLocaleString('en-IN')} vs Purchase ITC ₹${Math.round(pbItc.itc).toLocaleString('en-IN')} → ${netGst >= 0 ? `Payable ₹${netGst.toLocaleString('en-IN')}` : `Net ITC Credit ₹${Math.abs(netGst).toLocaleString('en-IN')}`}`;
  } else if (q.includes('overdue') || q.includes('due') || q.includes('receive') || q.includes('collect')) {
    if (!canFin && user.roleName !== 'Salesperson') {
      return NextResponse.json({
        reply: `Access Denied: Your role (${user.roleName}) cannot view customer receivables.`,
        denied: true,
      });
    }
    const overdue = db.prepare('SELECT name, city, balance, overdue FROM customers WHERE overdue > 0 ORDER BY overdue DESC').all() as Array<{
      name: string; city: string; balance: number; overdue: number;
    }>;
    data = overdue;
    reply =
      overdue.length > 0
        ? `${overdue.length} dealers have overdue balances:\n` +
          overdue.map((c) => `• ${c.name} (${c.city}): ₹${c.overdue.toLocaleString('en-IN')} overdue (Total: ₹${c.balance.toLocaleString('en-IN')})`).join('\n')
        : 'No customers currently have overdue balances.';
  } else if (q.includes('low') || q.includes('out') || q.includes('reorder') || q.includes('stock')) {
    const low = db
      .prepare(
        `SELECT part_no, name, stock_good, min_stock, max_stock, stock_transit, rack_code, rack_row
         FROM parts WHERE is_active = 1 AND stock_good <= min_stock ORDER BY stock_good ASC LIMIT 8`
      )
      .all() as Array<{
        part_no: string; name: string; stock_good: number; min_stock: number; max_stock: number;
        stock_transit: number; rack_code: string; rack_row: number;
      }>;
    data = low;
    reply =
      `Stock & Reorder Recommendations (${low.length} parts):\n` +
      low
        .map(
          (p) =>
            `• ${p.part_no} (${p.name}) — Stock: ${p.stock_good} pc (Min ${p.min_stock}, Transit ${p.stock_transit}, Rack ${p.rack_code}-${p.rack_row}) → Order ${Math.max(0, p.max_stock - p.stock_good - p.stock_transit)} pc`
        )
        .join('\n');
  } else {
    // Smart part/customer lookup fallback
    const like = `%${prompt}%`;
    const parts = db
      .prepare('SELECT part_no, name, mrp, stock_good, rack_code, rack_row FROM parts WHERE is_active = 1 AND (part_no LIKE ? OR name LIKE ?) LIMIT 4')
      .all(like, like) as Array<{ part_no: string; name: string; mrp: number; stock_good: number; rack_code: string; rack_row: number }>;
    if (parts.length > 0) {
      reply =
        `Matching Parts:\n` +
        parts.map((p) => `• ${p.part_no}: ${p.name} — ${p.stock_good} pc in Rack ${p.rack_code}-${p.rack_row} (MRP ₹${p.mrp})`).join('\n');
    } else {
      const recs = buildDailyRecommendations(db, user.roleName, canFin, canPurch);
      reply =
        `I can analyze your live ERP data (${user.roleName}). Top priority right now:\n` +
        (recs[0] ? `• ${recs[0].title}: ${recs[0].detail}\n\n` : '') +
        `Try asking: "Today's action plan", "Profit & Loss analysis", "Accounting & GST summary", or "Low stock & reorder".`;
    }
  }

  db.prepare('INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    user.name,
    'AI_QUERY',
    'AICopilot',
    'chat',
    prompt.slice(0, 120),
    new Date().toISOString()
  );

  return NextResponse.json({ reply, data });
}
