import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, hasPerm } from '@/lib/rbac';
import { getDb } from '@/lib/db';

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if ('error' in auth) return auth.error;
  const { user } = auth;
  const body = await req.json().catch(() => ({}));
  const prompt = String(body.prompt || '').trim();
  const q = prompt.toLowerCase();
  const db = getDb();

  if (!prompt) {
    return NextResponse.json({ reply: 'Ask me about low stock, reorder quantities, overdue customers, pending approvals, or monthly profit.' });
  }

  let reply = '';
  let data: unknown = null;

  if (q.includes('profit') || q.includes('revenue') || q.includes('sales') || q.includes('valuation')) {
    if (!hasPerm(user, 'view_financials')) {
      return NextResponse.json({
        reply: `Access Denied: Your role (${user.roleName}) does not have permission to view financial profit, revenue, or valuation figures. I can still help you with stock levels, rack locations, and open challans.`,
        denied: true,
      });
    }
    const inv = db.prepare("SELECT COUNT(*) as c, COALESCE(SUM(taxable_total), 0) as s, COALESCE(SUM(cost_total), 0) as cost FROM invoices WHERE status = 'ACTIVE'").get() as {
      c: number; s: number; cost: number;
    };
    const exp = db.prepare("SELECT COALESCE(SUM(amount), 0) as e FROM vouchers WHERE voucher_type = 'EX'").get() as { e: number };
    const val = db.prepare('SELECT COALESCE(SUM(stock_good * avg_cost), 0) as v, COALESCE(SUM(stock_good), 0) as pcs FROM parts WHERE is_active = 1').get() as {
      v: number; pcs: number;
    };
    const netProfit = Math.round(inv.s - inv.cost - exp.e);
    reply = `Live Financial Summary (M2K ENTERPRISES):\n• Sales (before GST): ₹${Math.round(inv.s).toLocaleString('en-IN')} across ${inv.c} active invoices\n• Cost of Parts: ₹${Math.round(inv.cost).toLocaleString('en-IN')}\n• Expenses: ₹${Math.round(exp.e).toLocaleString('en-IN')}\n• Net Profit: ₹${netProfit.toLocaleString('en-IN')}\n• Inventory Valuation: ₹${Math.round(val.v).toLocaleString('en-IN')} (${val.pcs.toLocaleString('en-IN')} pcs)`;
  } else if (q.includes('overdue') || q.includes('due') || q.includes('receive')) {
    if (!hasPerm(user, 'view_financials') && !hasPerm(user, 'manage_customers')) {
      return NextResponse.json({
        reply: `Access Denied: Your role (${user.roleName}) cannot view customer financial receivables.`,
        denied: true,
      });
    }
    const overdue = db
      .prepare('SELECT name, city, balance, overdue FROM customers WHERE overdue > 0 ORDER BY overdue DESC')
      .all() as Array<{ name: string; city: string; balance: number; overdue: number }>;
    data = overdue;
    reply =
      overdue.length > 0
        ? `${overdue.length} customers have overdue balances:\n` +
          overdue.map((c) => `• ${c.name} (${c.city}): ₹${c.overdue.toLocaleString('en-IN')} overdue (Total bal: ₹${c.balance.toLocaleString('en-IN')})`).join('\n')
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
      `Found ${low.length} parts at or below minimum stock:\n` +
      low
        .map(
          (p) =>
            `• ${p.part_no} (${p.name}) — Stock: ${p.stock_good} pc (Min ${p.min_stock}, Transit ${p.stock_transit}, Rack ${p.rack_code}-${p.rack_row}) → Suggested reorder: ${Math.max(0, p.max_stock - p.stock_good - p.stock_transit)} pc`
        )
        .join('\n');
  } else if (q.includes('approval') || q.includes('pending')) {
    const soCnt = (db.prepare("SELECT COUNT(*) as c FROM sales_orders WHERE status = 'WAITING_APPROVAL'").get() as { c: number }).c;
    const adjCnt = (db.prepare("SELECT COUNT(*) as c FROM stock_adjustments WHERE status = 'WAITING_APPROVAL'").get() as { c: number }).c;
    const pickCnt = (db.prepare("SELECT COUNT(*) as c FROM challans WHERE status = 'TO_PICK'").get() as { c: number }).c;
    reply = `Current Operational Queue:\n• Sales Orders waiting Admin approval: ${soCnt}\n• Stock Adjustments waiting approval: ${adjCnt}\n• Challans waiting to be picked: ${pickCnt}`;
  } else {
    reply = `I'm the M2K AI Business Copilot (RBAC-enforced for ${user.roleName}). Try asking:\n• "Which parts are low on stock or need reorder?"\n• "Show customers with overdue payments"\n• "What is our current profit and inventory valuation?"\n• "How many approvals or challans are pending?"`;
  }

  db.prepare(
    'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(user.name, 'AI_QUERY', 'AICopilot', 'chat', prompt.slice(0, 120), new Date().toISOString());

  return NextResponse.json({ reply, data });
}
