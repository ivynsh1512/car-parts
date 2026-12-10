import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, hasPerm } from '@/lib/rbac';
import { getDb } from '@/lib/db';

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if ('error' in auth) return auth.error;
  const { user } = auth;
  const db = getDb();

  const period = req.nextUrl.searchParams.get('p') || 'm'; // d | m | y
  const showFinancials = hasPerm(user, 'view_financials');
  const showCost = hasPerm(user, 'view_cost');
  const isSalesperson = user.roleName === 'Salesperson';

  const dateFilter =
    period === 'd'
      ? "invoice_date = '2026-12-10'"
      : period === 'y'
      ? "invoice_date >= '2026-04-01'"
      : "invoice_date >= '2026-12-01'";

  const invStats = db
    .prepare(
      `SELECT COUNT(*) as cnt, COALESCE(SUM(taxable_total), 0) as sales, COALESCE(SUM(cost_total), 0) as cost
       FROM invoices WHERE status = 'ACTIVE' AND ${dateFilter}`
    )
    .get() as { cnt: number; sales: number; cost: number };

  const expRow = db
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) as exp FROM vouchers WHERE voucher_type = 'EX'`
    )
    .get() as { exp: number };

  const purchRow = db
    .prepare(`SELECT COALESCE(SUM(taxable_total), 0) as purch FROM purchase_bills`)
    .get() as { purch: number };

  const expenses = period === 'd' ? 0 : period === 'm' ? expRow.exp : expRow.exp * 11;
  const purchases = period === 'd' ? 0 : period === 'm' ? purchRow.purch : purchRow.purch * 14;
  const profit = invStats.sales - invStats.cost - expenses;

  // Salesperson personal KPI
  let personalSales = null;
  if (isSalesperson) {
    const spRow = db
      .prepare(
        `SELECT COUNT(*) as cnt, COALESCE(SUM(taxable_total), 0) as sales
         FROM invoices WHERE status = 'ACTIVE' AND salesperson_id = ?`
      )
      .get(user.id) as { cnt: number; sales: number };
    personalSales = {
      sales: spRow.sales,
      invoices: spRow.cnt,
      target: user.monthlyTarget,
    };
  }

  // Pipeline counts
  const waitingApproval = (
    db.prepare("SELECT COUNT(*) as c FROM sales_orders WHERE status = 'WAITING_APPROVAL'").get() as { c: number }
  ).c;
  const openOrders = (
    db.prepare("SELECT COUNT(*) as c FROM sales_orders WHERE doc_type = 'SO' AND status = 'OPEN'").get() as { c: number }
  ).c;
  const toPick = (db.prepare("SELECT COUNT(*) as c FROM challans WHERE status = 'TO_PICK'").get() as { c: number }).c;
  const makeInvoice = (db.prepare("SELECT COUNT(*) as c FROM challans WHERE status = 'PICKED'").get() as { c: number }).c;
  const checkPack = (
    db.prepare("SELECT COUNT(*) as c FROM invoices WHERE dispatch_status = 'CHECK_PACK'").get() as { c: number }
  ).c;
  const lrPending = (
    db.prepare("SELECT COUNT(*) as c FROM invoices WHERE dispatch_status = 'LR_PENDING'").get() as { c: number }
  ).c;

  // Alerts
  const outOfStock = (db.prepare('SELECT COUNT(*) as c FROM parts WHERE is_active = 1 AND stock_good = 0').get() as { c: number }).c;
  const lowStock = (
    db.prepare('SELECT COUNT(*) as c FROM parts WHERE is_active = 1 AND stock_good > 0 AND stock_good <= min_stock').get() as { c: number }
  ).c;
  const overdueCusts = (db.prepare('SELECT COUNT(*) as c FROM customers WHERE overdue > 0').get() as { c: number }).c;
  const openWarranty = (db.prepare("SELECT COUNT(*) as c FROM warranty_claims WHERE stage != 'CLOSED'").get() as { c: number }).c;
  const inTransitBills = (db.prepare("SELECT COUNT(*) as c FROM purchase_bills WHERE status = 'IN_TRANSIT'").get() as { c: number }).c;
  const pendingClaims = (db.prepare("SELECT COUNT(*) as c FROM supplier_claims WHERE status = 'PENDING'").get() as { c: number }).c;
  const einvPending = (
    db.prepare("SELECT COUNT(*) as c FROM invoices WHERE status = 'ACTIVE' AND irn_locked = 0 AND customer_id != 'C01'").get() as { c: number }
  ).c;
  const adjWaiting = (db.prepare("SELECT COUNT(*) as c FROM stock_adjustments WHERE status = 'WAITING_APPROVAL'").get() as { c: number }).c;

  // Godown summary
  const stockSummary = db
    .prepare(
      `SELECT COUNT(*) as parts_cnt, COALESCE(SUM(stock_good), 0) as total_pcs,
              COALESCE(SUM(stock_good * avg_cost), 0) as total_val
       FROM parts WHERE is_active = 1`
    )
    .get() as { parts_cnt: number; total_pcs: number; total_val: number };

  // Receivables & Payables
  const recRow = db
    .prepare('SELECT COALESCE(SUM(balance), 0) as tot, COALESCE(SUM(overdue), 0) as ov FROM customers')
    .get() as { tot: number; ov: number };
  const payRow = db
    .prepare('SELECT COALESCE(SUM(balance), 0) as tot, COUNT(CASE WHEN balance > 0 THEN 1 END) as sups FROM suppliers')
    .get() as { tot: number; sups: number };

  // Best selling parts
  const bestParts = db
    .prepare(
      `SELECT p.id, p.part_no, p.name, COALESCE(SUM(ii.qty), 0) as qty, COALESCE(SUM(ii.line_total), 0) as amount
       FROM parts p LEFT JOIN invoice_items ii ON p.id = ii.part_id
       WHERE p.is_active = 1
       GROUP BY p.id ORDER BY qty DESC, p.stock_good DESC LIMIT 6`
    )
    .all() as Array<{ id: string; part_no: string; name: string; qty: number; amount: number }>;

  // Recent transactions
  const recentTx = showFinancials
    ? db
        .prepare(
          `SELECT voucher_no as doc_no, party_name as party, voucher_type as type, voucher_date as dt, amount
           FROM vouchers ORDER BY voucher_date DESC, id DESC LIMIT 6`
        )
        .all()
    : [];

  // 14-day sales bar series
  const chartDays = [
    { day: '27 Nov', amount: 48200 },
    { day: '28 Nov', amount: 61500 },
    { day: '29 Nov', amount: 0 },
    { day: '30 Nov', amount: 54900 },
    { day: '01 Dec', amount: 39400 },
    { day: '02 Dec', amount: 71200 },
    { day: '03 Dec', amount: 44800 },
    { day: '04 Dec', amount: 52300 },
    { day: '05 Dec', amount: 63900 },
    { day: '06 Dec', amount: 0 },
    { day: '07 Dec', amount: 41200 },
    { day: '08 Dec', amount: 58400 },
    { day: '09 Dec', amount: 36304 },
    { day: '10 Dec', amount: Math.round(invStats.sales) },
  ];

  return NextResponse.json({
    period,
    financials: showFinancials
      ? {
          sales: Math.round(invStats.sales),
          invoicesCount: invStats.cnt,
          costOfParts: Math.round(invStats.cost),
          expenses: Math.round(expenses),
          profit: Math.round(profit),
          purchases: Math.round(purchases),
          receivables: Math.round(recRow.tot),
          overdueReceivables: Math.round(recRow.ov),
          payables: Math.round(payRow.tot),
          paySuppliersCount: payRow.sups,
        }
      : null,
    personalSales,
    pipeline: {
      waitingApproval,
      makeChallan: openOrders,
      toPick,
      makeInvoice,
      checkPack,
      lrPending,
    },
    alerts: {
      approvalsWaiting: user.roleName === 'Admin' ? waitingApproval + adjWaiting : null,
      outOfStock,
      belowMinimum: lowStock,
      customersOverdue: showFinancials || isSalesperson ? overdueCusts : null,
      warrantyOpen: openWarranty,
      inTransitBills: hasPerm(user, 'manage_purchase') || user.roleName === 'Warehouse staff' ? inTransitBills : null,
      claimsPending: hasPerm(user, 'manage_purchase') || user.roleName === 'Warehouse staff' ? pendingClaims : null,
      einvPending: showFinancials ? einvPending : null,
    },
    godown: {
      name: 'Main godown',
      pieces: stockSummary.total_pcs,
      partsCount: stockSummary.parts_cnt,
      costValue: showCost ? Math.round(stockSummary.total_val) : null,
    },
    bestParts: bestParts.map((bp) => ({
      ...bp,
      amount: showFinancials ? Math.round(bp.amount) : null,
    })),
    recentTx,
    chartDays: showFinancials || isSalesperson ? chartDays : [],
  });
}
