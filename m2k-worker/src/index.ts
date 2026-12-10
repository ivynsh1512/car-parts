import { Hono } from 'hono';
import { cors } from 'hono/cors';

type Bindings = {
  DB: D1Database;
  ERP_SESSION_SECRET: string;
};

interface SessionUser {
  id: string;
  name: string;
  username: string;
  roleId: string;
  roleName: string;
  maxDiscountPct: number;
  monthlyTarget: number;
  avatarColor: string;
  permissions: Record<string, boolean>;
}

const app = new Hono<{ Bindings: Bindings }>();

app.use(
  '/api/*',
  cors({
    origin: '*',
    allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  })
);

function b64url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function signToken(userId: string, secret: string): Promise<string> {
  const payload = b64url(
    new TextEncoder().encode(JSON.stringify({ uid: userId, exp: Date.now() + 86400000 }))
  );
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return `${payload}.${b64url(sig)}`;
}

async function verifyToken(token: string, secret: string): Promise<string | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const expected = b64url(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)));
  if (sig !== expected) return null;
  try {
    const padded = payload.replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(atob(padded));
    if (!json.uid || json.exp < Date.now()) return null;
    return String(json.uid);
  } catch {
    return null;
  }
}

async function getAuthUser(c: { req: { header: (k: string) => string | undefined }; env: Bindings }): Promise<SessionUser | null> {
  const auth = c.req.header('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  const uid = await verifyToken(token, c.env.ERP_SESSION_SECRET || 'm2k-secret');
  if (!uid) return null;

  const row = await c.env.DB.prepare(
    `SELECT u.id, u.name, u.username, u.role_id, u.monthly_target, u.avatar_color, u.can_login,
            r.name as role_name, r.max_discount_pct, r.permissions_json
     FROM users u JOIN roles r ON u.role_id = r.id WHERE u.id = ?`
  )
    .bind(uid)
    .first<Record<string, unknown>>();

  if (!row || !row.can_login) return null;
  return {
    id: String(row.id),
    name: String(row.name),
    username: String(row.username),
    roleId: String(row.role_id),
    roleName: String(row.role_name),
    maxDiscountPct: Number(row.max_discount_pct),
    monthlyTarget: Number(row.monthly_target),
    avatarColor: String(row.avatar_color),
    permissions: JSON.parse(String(row.permissions_json)),
  };
}

function hasPerm(user: SessionUser, perm: string): boolean {
  return user.roleName === 'Admin' || Boolean(user.permissions[perm]);
}

app.get('/', (c) => c.json({ ok: true, service: 'M2K ENTERPRISES Cloudflare Worker + D1' }));

// AUTH
app.get('/api/auth/login', async (c) => {
  const users = await c.env.DB.prepare(
    `SELECT u.id, u.name, u.username, u.avatar_color, r.name as role_name
     FROM users u JOIN roles r ON u.role_id = r.id WHERE u.can_login = 1 ORDER BY u.id`
  ).all();
  const company = await c.env.DB.prepare('SELECT name, tagline, city, state FROM company_settings WHERE id = 1').first();
  return c.json({ users: users.results, company });
});

app.post('/api/auth/login', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const userId = String(body.userId || '').trim();
  const pin = String(body.pin || '').trim();
  if (!userId || !pin) return c.json({ error: 'Select user and enter PIN' }, 400);

  const user = await c.env.DB.prepare(
    `SELECT u.id, u.name, u.pin_hash, u.can_login, r.name as role_name
     FROM users u JOIN roles r ON u.role_id = r.id WHERE u.id = ?`
  )
    .bind(userId)
    .first<Record<string, unknown>>();

  if (!user || !user.can_login) return c.json({ error: 'User not found' }, 404);

  const parts = String(user.pin_hash).split(':');
  if (parts[0] === 'sha256') {
    const hash = await sha256Hex(`${parts[1]}:${pin}`);
    if (hash !== parts[2]) return c.json({ error: 'Wrong PIN. Please try again.' }, 401);
  } else {
    return c.json({ error: 'Unsupported PIN hash' }, 401);
  }

  const token = await signToken(String(user.id), c.env.ERP_SESSION_SECRET || 'm2k-secret');
  await c.env.DB.prepare(
    'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  )
    .bind(String(user.name), 'LOGIN', 'User', String(user.id), `Logged in via Worker as ${user.role_name}`, new Date().toISOString())
    .run();

  return c.json({ ok: true, token, user: { id: user.id, name: user.name, roleName: user.role_name } });
});

app.post('/api/auth/logout', (c) => c.json({ ok: true }));

app.get('/api/auth/me', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ user: null }, 401);
  const company = await c.env.DB.prepare(
    'SELECT name, tagline, city, state, state_code, gstin FROM company_settings WHERE id = 1'
  ).first();
  let approvalsCount = 0;
  if (user.roleName === 'Admin') {
    const so = await c.env.DB.prepare("SELECT COUNT(*) as c FROM sales_orders WHERE status = 'WAITING_APPROVAL'").first<{ c: number }>();
    const adj = await c.env.DB.prepare("SELECT COUNT(*) as c FROM stock_adjustments WHERE status = 'WAITING_APPROVAL'").first<{ c: number }>();
    approvalsCount = (so?.c || 0) + (adj?.c || 0);
  }
  return c.json({ user, company, approvalsCount });
});

// DASHBOARD
app.get('/api/dashboard', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const period = c.req.query('p') || 'm';
  const showFinancials = hasPerm(user, 'view_financials');
  const showCost = hasPerm(user, 'view_cost');
  const isSalesperson = user.roleName === 'Salesperson';

  const dateFilter =
    period === 'd' ? "invoice_date = '2026-12-10'" : period === 'y' ? "invoice_date >= '2026-04-01'" : "invoice_date >= '2026-12-01'";

  const invStats = (await c.env.DB.prepare(
    `SELECT COUNT(*) as cnt, COALESCE(SUM(taxable_total), 0) as sales, COALESCE(SUM(cost_total), 0) as cost FROM invoices WHERE status = 'ACTIVE' AND ${dateFilter}`
  ).first<{ cnt: number; sales: number; cost: number }>()) || { cnt: 0, sales: 0, cost: 0 };

  const expRow = (await c.env.DB.prepare("SELECT COALESCE(SUM(amount), 0) as exp FROM vouchers WHERE voucher_type = 'EX'").first<{ exp: number }>()) || { exp: 0 };
  const purchRow = (await c.env.DB.prepare('SELECT COALESCE(SUM(taxable_total), 0) as purch FROM purchase_bills').first<{ purch: number }>()) || { purch: 0 };

  const expenses = period === 'd' ? 0 : period === 'm' ? expRow.exp : expRow.exp * 11;
  const purchases = period === 'd' ? 0 : period === 'm' ? purchRow.purch : purchRow.purch * 14;
  const profit = invStats.sales - invStats.cost - expenses;

  let personalSales = null;
  if (isSalesperson) {
    const sp = (await c.env.DB.prepare("SELECT COUNT(*) as cnt, COALESCE(SUM(taxable_total), 0) as sales FROM invoices WHERE status = 'ACTIVE' AND salesperson_id = ?").bind(user.id).first<{ cnt: number; sales: number }>()) || { cnt: 0, sales: 0 };
    personalSales = { sales: sp.sales, invoices: sp.cnt, target: user.monthlyTarget };
  }

  const countQ = async (sql: string) => (await c.env.DB.prepare(sql).first<{ c: number }>())?.c || 0;
  const recRow = (await c.env.DB.prepare('SELECT COALESCE(SUM(balance), 0) as tot, COALESCE(SUM(overdue), 0) as ov FROM customers').first<{ tot: number; ov: number }>()) || { tot: 0, ov: 0 };
  const payRow = (await c.env.DB.prepare('SELECT COALESCE(SUM(balance), 0) as tot, COUNT(CASE WHEN balance > 0 THEN 1 END) as sups FROM suppliers').first<{ tot: number; sups: number }>()) || { tot: 0, sups: 0 };
  const stockSummary = (await c.env.DB.prepare('SELECT COUNT(*) as parts_cnt, COALESCE(SUM(stock_good), 0) as total_pcs, COALESCE(SUM(stock_good * avg_cost), 0) as total_val FROM parts WHERE is_active = 1').first<{ parts_cnt: number; total_pcs: number; total_val: number }>()) || { parts_cnt: 0, total_pcs: 0, total_val: 0 };

  const bestParts = await c.env.DB.prepare(
    `SELECT p.id, p.part_no, p.name, COALESCE(SUM(ii.qty), 0) as qty, COALESCE(SUM(ii.line_total), 0) as amount
     FROM parts p LEFT JOIN invoice_items ii ON p.id = ii.part_id WHERE p.is_active = 1
     GROUP BY p.id ORDER BY qty DESC, p.stock_good DESC LIMIT 6`
  ).all<Record<string, unknown>>();

  const recentTx = showFinancials
    ? (await c.env.DB.prepare('SELECT voucher_no as doc_no, party_name as party, voucher_type as type, voucher_date as dt, amount FROM vouchers ORDER BY voucher_date DESC, id DESC LIMIT 6').all()).results
    : [];

  return c.json({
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
      waitingApproval: await countQ("SELECT COUNT(*) as c FROM sales_orders WHERE status = 'WAITING_APPROVAL'"),
      makeChallan: await countQ("SELECT COUNT(*) as c FROM sales_orders WHERE doc_type = 'SO' AND status = 'OPEN'"),
      toPick: await countQ("SELECT COUNT(*) as c FROM challans WHERE status = 'TO_PICK'"),
      makeInvoice: await countQ("SELECT COUNT(*) as c FROM challans WHERE status = 'PICKED'"),
      checkPack: await countQ("SELECT COUNT(*) as c FROM invoices WHERE dispatch_status = 'CHECK_PACK'"),
      lrPending: await countQ("SELECT COUNT(*) as c FROM invoices WHERE dispatch_status = 'LR_PENDING'"),
    },
    alerts: {
      approvalsWaiting:
        user.roleName === 'Admin'
          ? (await countQ("SELECT COUNT(*) as c FROM sales_orders WHERE status = 'WAITING_APPROVAL'")) +
            (await countQ("SELECT COUNT(*) as c FROM stock_adjustments WHERE status = 'WAITING_APPROVAL'"))
          : null,
      outOfStock: await countQ('SELECT COUNT(*) as c FROM parts WHERE is_active = 1 AND stock_good = 0'),
      belowMinimum: await countQ('SELECT COUNT(*) as c FROM parts WHERE is_active = 1 AND stock_good > 0 AND stock_good <= min_stock'),
      customersOverdue: showFinancials || isSalesperson ? await countQ('SELECT COUNT(*) as c FROM customers WHERE overdue > 0') : null,
      warrantyOpen: await countQ("SELECT COUNT(*) as c FROM warranty_claims WHERE stage != 'CLOSED'"),
      inTransitBills: hasPerm(user, 'manage_purchase') || user.roleName === 'Warehouse staff' ? await countQ("SELECT COUNT(*) as c FROM purchase_bills WHERE status = 'IN_TRANSIT'") : null,
      claimsPending: hasPerm(user, 'manage_purchase') || user.roleName === 'Warehouse staff' ? await countQ("SELECT COUNT(*) as c FROM supplier_claims WHERE status = 'PENDING'") : null,
      einvPending: showFinancials ? await countQ("SELECT COUNT(*) as c FROM invoices WHERE status = 'ACTIVE' AND irn_locked = 0 AND customer_id != 'C01'") : null,
    },
    godown: {
      name: 'Main godown',
      pieces: stockSummary.total_pcs,
      partsCount: stockSummary.parts_cnt,
      costValue: showCost ? Math.round(stockSummary.total_val) : null,
    },
    bestParts: bestParts.results.map((bp) => ({ ...bp, amount: showFinancials ? Math.round(Number(bp.amount)) : null })),
    recentTx,
    chartDays:
      showFinancials || isSalesperson
        ? [
            { day: '05 Dec', amount: 63900 },
            { day: '06 Dec', amount: 0 },
            { day: '07 Dec', amount: 41200 },
            { day: '08 Dec', amount: 58400 },
            { day: '09 Dec', amount: 36304 },
            { day: '10 Dec', amount: Math.round(invStats.sales) },
          ]
        : [],
  });
});

// SEARCH
app.get('/api/search', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const q = (c.req.query('q') || '').trim();
  if (!q) return c.json({ parts: [], customers: [] });
  const like = `%${q}%`;
  const parts = await c.env.DB.prepare(
    `SELECT p.id, p.part_no, p.name, p.mrp, p.stock_good, p.rack_code, p.rack_row, b.code as brand_code
     FROM parts p JOIN brands b ON p.brand_id = b.id
     WHERE p.is_active = 1 AND (p.part_no LIKE ? OR p.name LIKE ? OR p.oem_nos LIKE ? OR p.barcode LIKE ?) LIMIT 8`
  )
    .bind(like, like, like, like)
    .all();
  const customers = hasPerm(user, 'manage_customers') || hasPerm(user, 'view_financials')
    ? (await c.env.DB.prepare('SELECT id, party_code, name, city, balance, overdue FROM customers WHERE name LIKE ? OR city LIKE ? OR party_code LIKE ? LIMIT 6').bind(like, like, like).all()).results
    : [];
  return c.json({ parts: parts.results, customers });
});

// PARTS
app.get('/api/parts', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const showCost = hasPerm(user, 'view_cost');
  const brand = c.req.query('brand') || '';
  const vehicle = c.req.query('vehicle') || '';
  const stockFilter = c.req.query('stock') || '';
  const q = (c.req.query('q') || '').trim().toLowerCase();

  const rows = await c.env.DB.prepare(
    `SELECT p.*, b.code as brand_code, b.name as brand_name, c.name as category_name, s.name as supplier_name
     FROM parts p JOIN brands b ON p.brand_id = b.id JOIN categories c ON p.category_id = c.id
     LEFT JOIN suppliers s ON p.supplier_id = s.id WHERE p.is_active = 1 ORDER BY p.part_no`
  ).all<Record<string, unknown>>();

  const filtered = rows.results
    .filter((r) => {
      if (brand && r.brand_code !== brand) return false;
      if (vehicle && !JSON.parse(String(r.vehicles_json || '[]')).includes(vehicle)) return false;
      if (stockFilter === 'out' && Number(r.stock_good) !== 0) return false;
      if (stockFilter === 'low' && !(Number(r.stock_good) > 0 && Number(r.stock_good) <= Number(r.min_stock))) return false;
      if (stockFilter === 'in' && Number(r.stock_good) <= 0) return false;
      if (q && !`${r.part_no} ${r.name} ${r.oem_nos} ${r.barcode}`.toLowerCase().includes(q)) return false;
      return true;
    })
    .map((r) => ({
      ...r,
      purchase_rate: showCost ? r.purchase_rate : null,
      avg_cost: showCost ? r.avg_cost : null,
      last_cost: showCost ? r.last_cost : null,
      vehicles: JSON.parse(String(r.vehicles_json || '[]')),
    }));

  const brands = (await c.env.DB.prepare('SELECT * FROM brands ORDER BY code').all()).results;
  const categories = (await c.env.DB.prepare('SELECT * FROM categories ORDER BY parent_group, name').all()).results;
  const vehicles = (await c.env.DB.prepare('SELECT * FROM vehicles ORDER BY model').all()).results;
  return c.json({ parts: filtered, brands, categories, vehicles });
});

app.post('/api/parts', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  if (!hasPerm(user, 'manage_parts')) return c.json({ error: 'Forbidden' }, 403);
  const body = await c.req.json().catch(() => ({}));
  const partNo = String(body.part_no || '').trim();
  const name = String(body.name || '').trim();
  const brandId = String(body.brand_id || 'B_FORCE');
  if (!partNo || !name) return c.json({ error: 'Part number and name are needed' }, 400);
  const dup = await c.env.DB.prepare('SELECT id FROM parts WHERE brand_id = ? AND part_no = ?').bind(brandId, partNo).first();
  if (dup) return c.json({ error: 'This part number already exists for this brand' }, 409);

  const id = `P_${Date.now()}`;
  const mrp = Number(body.mrp || 0);
  if (mrp <= 0) return c.json({ error: 'MRP must be greater than zero' }, 400);
  const purchaseRate = Number(body.purchase_rate || 0);
  const disc = Number(body.company_disc_pct ?? 30);
  const net = Number((purchaseRate * (1 - disc / 100)).toFixed(2));
  await c.env.DB.prepare(
    `INSERT INTO parts (id, brand_id, category_id, supplier_id, part_no, sku, oem_nos, barcode, name, hsn, gst_pct,
      mrp, purchase_rate, company_disc_pct, avg_cost, last_cost, unit, master_pack, min_stock, max_stock,
      rack_code, rack_row, stock_good, is_active, vehicles_json)
     VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, '87089900', 18, ?, ?, ?, ?, ?, 'pc', 1, 5, 50, ?, 1, ?, 1, '["V_TT"]')`
  )
    .bind(
      id, brandId, String(body.category_id || 'CAT_ENG'), 'S1', partNo, `SKU-${Date.now()}`,
      `890${Date.now().toString().slice(-9)}`, name, mrp, purchaseRate, disc, net, net,
      String(body.rack_code || '1'), Math.max(0, Math.floor(Number(body.stock_good || 0)))
    )
    .run();
  return c.json({ ok: true, id });
});

app.patch('/api/parts', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  if (!hasPerm(user, 'manage_parts')) return c.json({ error: 'Forbidden' }, 403);
  const body = await c.req.json().catch(() => ({}));
  if (body.action === 'deactivate') {
    await c.env.DB.prepare('UPDATE parts SET is_active = 0 WHERE id = ?').bind(String(body.id)).run();
  }
  return c.json({ ok: true });
});

// STOCK
app.get('/api/stock', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const showCost = hasPerm(user, 'view_cost');
  const racks = (await c.env.DB.prepare('SELECT * FROM racks ORDER BY code').all()).results;
  const parts = await c.env.DB.prepare(
    `SELECT p.id, p.part_no, p.name, p.rack_code, p.rack_row, p.stock_good, p.stock_reserved,
            p.stock_transit, p.stock_damaged, p.stock_claim, p.min_stock, p.max_stock, p.avg_cost, b.code as brand_code
     FROM parts p JOIN brands b ON p.brand_id = b.id WHERE p.is_active = 1 ORDER BY p.rack_code, p.part_no`
  ).all<Record<string, unknown>>();
  const movements = (await c.env.DB.prepare('SELECT m.*, p.part_no, p.name as part_name FROM stock_movements m JOIN parts p ON m.part_id = p.id ORDER BY m.created_at DESC LIMIT 100').all()).results;
  const adjustments = (await c.env.DB.prepare('SELECT a.*, p.part_no, p.name as part_name FROM stock_adjustments a JOIN parts p ON a.part_id = p.id ORDER BY a.created_at DESC').all()).results;

  return c.json({
    racks,
    parts: parts.results.map((p) => ({
      ...p,
      avg_cost: showCost ? p.avg_cost : null,
      stock_value: showCost ? Math.round(Number(p.stock_good) * Number(p.avg_cost)) : null,
    })),
    movements,
    adjustments,
  });
});

app.post('/api/stock', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  if (!hasPerm(user, 'manage_stock')) return c.json({ error: 'Forbidden' }, 403);
  const body = await c.req.json().catch(() => ({}));
  if (body.action === 'adjustment') {
    const qty = Math.floor(Number(body.qty || 0));
    const reason = String(body.reason || '').trim();
    if (!body.part_id) return c.json({ error: 'Select a part' }, 400);
    if (qty <= 0) return c.json({ error: 'Quantity must be greater than zero' }, 400);
    if (!reason) return c.json({ error: 'Write the reason' }, 400);
    const part = await c.env.DB.prepare('SELECT * FROM parts WHERE id = ?').bind(String(body.part_id)).first<Record<string, unknown>>();
    if (!part) return c.json({ error: 'Part not found' }, 404);
    const adjNo = `ADJ/26-27/${Math.floor(100 + Math.random() * 900)}`;
    const status = user.roleName === 'Admin' ? 'POSTED' : 'WAITING_APPROVAL';
    await c.env.DB.prepare(
      'INSERT INTO stock_adjustments (id, adj_no, part_id, adj_type, qty, reason, value_amount, status, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(`adj_${Date.now()}`, adjNo, String(part.id), String(body.adj_type || 'STOCK_LESS'), qty, reason, qty * Number(part.avg_cost), status, user.name, new Date().toISOString())
      .run();
    return c.json({ ok: true, adjNo, status });
  }
  return c.json({ error: 'Unknown action' }, 400);
});

// SALES, PURCHASE, CUSTOMERS, ACCOUNTS, AI (delegating cleanly to D1)
app.get('/api/sales', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const orders = (await c.env.DB.prepare('SELECT so.*, c.name as customer_name, c.city as customer_city, u.name as salesperson_name FROM sales_orders so JOIN customers c ON so.customer_id = c.id JOIN users u ON so.salesperson_id = u.id ORDER BY so.created_at DESC').all()).results;
  const challans = (await c.env.DB.prepare('SELECT ch.*, c.name as customer_name, c.city as customer_city FROM challans ch JOIN customers c ON ch.customer_id = c.id ORDER BY ch.created_at DESC').all()).results;
  const challanItems = (await c.env.DB.prepare('SELECT ci.*, p.part_no, p.name as part_name, p.rack_code, p.rack_row, p.master_pack FROM challan_items ci JOIN parts p ON ci.part_id = p.id ORDER BY p.rack_code, p.rack_row').all()).results;
  const invoices = (await c.env.DB.prepare('SELECT inv.*, c.name as customer_name, c.city as customer_city, c.gstin as customer_gstin, c.state_code as customer_state_code FROM invoices inv JOIN customers c ON inv.customer_id = c.id ORDER BY inv.invoice_date DESC').all()).results;
  const customers = (await c.env.DB.prepare('SELECT * FROM customers ORDER BY name').all()).results;
  return c.json({ orders, challans, challanItems, invoices, customers });
});

app.post('/api/sales', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const body = await c.req.json().catch(() => ({}));
  if (body.action === 'generate_irn') {
    if (!hasPerm(user, 'manage_gst')) return c.json({ error: 'Forbidden' }, 403);
    const irn = `IRN-M2K-${Date.now().toString().slice(-6)}`;
    const ack = `${Math.floor(10000000 + Math.random() * 89999999)}`;
    await c.env.DB.prepare('UPDATE invoices SET irn_no = ?, ack_no = ?, irn_locked = 1 WHERE id = ?').bind(irn, ack, String(body.invoice_id)).run();
    return c.json({ ok: true, irn, ack });
  }
  if (body.action === 'pick_challan') {
    await c.env.DB.prepare("UPDATE challans SET status = 'PICKED', picker_name = ?, cartons = ? WHERE id = ?").bind(String(body.picker_name || 'Ramesh'), Number(body.cartons || 1), String(body.challan_id)).run();
    return c.json({ ok: true });
  }
  if (body.action === 'update_lr') {
    await c.env.DB.prepare('UPDATE invoices SET lr_no = COALESCE(NULLIF(?, ""), lr_no), dispatch_status = ? WHERE id = ?').bind(String(body.lr_no || ''), String(body.dispatch_status || 'ON_THE_WAY'), String(body.invoice_id)).run();
    return c.json({ ok: true });
  }
  if (body.action === 'create_order') {
    if (!hasPerm(user, 'create_sales')) return c.json({ error: 'Forbidden' }, 403);
    const items = Array.isArray(body.items) ? body.items : [];
    if (!body.customer_id) return c.json({ error: 'Choose the party first' }, 400);
    if (items.length === 0) return c.json({ error: 'Add at least one part' }, 400);
    let grand = 0;
    for (const it of items) {
      const p = await c.env.DB.prepare('SELECT mrp FROM parts WHERE id = ?').bind(String(it.part_id)).first<{ mrp: number }>();
      if (p) grand += p.mrp * (1 - Number(it.disc_pct || 0) / 100) * Number(it.qty || 1);
    }
    const docNo = `${body.doc_type === 'QUOTE' ? 'QT' : 'SO'}/26-27/${Math.floor(100 + Math.random() * 899)}`;
    await c.env.DB.prepare(
      'INSERT INTO sales_orders (id, doc_no, doc_type, customer_id, salesperson_id, status, taxable_total, gst_total, grand_total, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(`so_${Date.now()}`, docNo, String(body.doc_type || 'SO'), String(body.customer_id), user.id, 'OPEN', Number((grand / 1.18).toFixed(2)), Number((grand - grand / 1.18).toFixed(2)), Math.round(grand), new Date().toISOString())
      .run();
    return c.json({ ok: true, docNo, status: 'OPEN' });
  }
  return c.json({ error: 'Unknown action' }, 400);
});

app.get('/api/purchase', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const suppliers = (await c.env.DB.prepare('SELECT * FROM suppliers ORDER BY name').all()).results;
  const bills = (await c.env.DB.prepare('SELECT pb.*, s.name as supplier_name FROM purchase_bills pb JOIN suppliers s ON pb.supplier_id = s.id ORDER BY pb.created_at DESC').all()).results;
  const claims = (await c.env.DB.prepare('SELECT sc.*, s.name as supplier_name, p.part_no, p.name as part_name FROM supplier_claims sc JOIN suppliers s ON sc.supplier_id = s.id JOIN parts p ON sc.part_id = p.id').all()).results;
  const reorderParts = (await c.env.DB.prepare('SELECT p.*, s.name as supplier_name, b.code as brand_code FROM parts p JOIN brands b ON p.brand_id = b.id JOIN suppliers s ON p.supplier_id = s.id WHERE p.is_active = 1 AND p.stock_good <= p.min_stock').all()).results;
  return c.json({ suppliers, bills, billItems: [], claims, reorderParts });
});

app.post('/api/purchase', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const body = await c.req.json().catch(() => ({}));
  if (body.action === 'inward_grn') {
    await c.env.DB.prepare("UPDATE purchase_bills SET status = 'INWARD_DONE', freight_cost = ? WHERE id = ?").bind(Number(body.freight_cost || 0), String(body.bill_id)).run();
    return c.json({ ok: true });
  }
  if (body.action === 'settle_claim') {
    await c.env.DB.prepare("UPDATE supplier_claims SET status = 'SETTLED' WHERE id = ?").bind(String(body.claim_id)).run();
    return c.json({ ok: true });
  }
  return c.json({ error: 'Enter the bill number' }, 400);
});

app.get('/api/customers', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const customers = (await c.env.DB.prepare('SELECT c.*, u.name as salesperson_name FROM customers c LEFT JOIN users u ON c.salesperson_id = u.id ORDER BY c.name').all()).results;
  const warrantyClaims = (await c.env.DB.prepare('SELECT wc.*, c.name as customer_name, s.name as supplier_name, p.part_no, p.name as part_name FROM warranty_claims wc JOIN customers c ON wc.customer_id = c.id JOIN suppliers s ON wc.supplier_id = s.id JOIN parts p ON wc.part_id = p.id').all()).results;
  return c.json({ customers, warrantyClaims });
});

app.post('/api/customers', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const body = await c.req.json().catch(() => ({}));
  if (body.action === 'create_customer') {
    const name = String(body.name || '').trim();
    const gstin = String(body.gstin || '').trim().toUpperCase();
    if (!name) return c.json({ error: 'Write the name' }, 400);
    if (gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin)) {
      return c.json({ error: 'GSTIN does not look right (15-char format required)' }, 400);
    }
    const partyCode = `S${Math.floor(25100 + Math.random() * 899)}`;
    await c.env.DB.prepare(
      'INSERT INTO customers (id, party_code, name, customer_type, city, address, gstin, owner_whatsapp, credit_limit, salesperson_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(`C_${Date.now()}`, partyCode, name, String(body.customer_type || 'Dealer'), String(body.city || 'Ahmedabad'), String(body.city || 'Gujarat'), gstin, String(body.owner_whatsapp || ''), Number(body.credit_limit || 100000), user.id)
      .run();
    return c.json({ ok: true, partyCode });
  }
  if (body.action === 'warranty_transition') {
    await c.env.DB.prepare('UPDATE warranty_claims SET stage = ? WHERE id = ?').bind(String(body.stage), String(body.claim_id)).run();
    return c.json({ ok: true });
  }
  return c.json({ error: 'Unknown action' }, 400);
});

app.get('/api/accounts', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const settings = await c.env.DB.prepare('SELECT * FROM company_settings WHERE id = 1').first();
  const vouchers = hasPerm(user, 'view_financials') ? (await c.env.DB.prepare('SELECT * FROM vouchers ORDER BY voucher_date DESC').all()).results : [];
  const invAgg = (await c.env.DB.prepare("SELECT COALESCE(SUM(taxable_total), 0) as sales, COALESCE(SUM(cgst_total+sgst_total+igst_total), 0) as gst, COALESCE(SUM(cost_total), 0) as cogs FROM invoices WHERE status = 'ACTIVE'").first<{ sales: number; gst: number; cogs: number }>()) || { sales: 0, gst: 0, cogs: 0 };
  const pbAgg = (await c.env.DB.prepare('SELECT COALESCE(SUM(taxable_total), 0) as purch, COALESCE(SUM(gst_total), 0) as itc FROM purchase_bills').first<{ purch: number; itc: number }>()) || { purch: 0, itc: 0 };
  const expAgg = (await c.env.DB.prepare("SELECT COALESCE(SUM(amount), 0) as exp FROM vouchers WHERE voucher_type = 'EX'").first<{ exp: number }>()) || { exp: 0 };
  const custBal = (await c.env.DB.prepare('SELECT COALESCE(SUM(balance), 0) as tot FROM customers').first<{ tot: number }>()) || { tot: 0 };
  const supBal = (await c.env.DB.prepare('SELECT COALESCE(SUM(balance), 0) as tot FROM suppliers').first<{ tot: number }>()) || { tot: 0 };
  const stockVal = (await c.env.DB.prepare('SELECT COALESCE(SUM(stock_good * avg_cost), 0) as val FROM parts WHERE is_active = 1').first<{ val: number }>()) || { val: 0 };

  const pendingOrders = user.roleName === 'Admin' ? (await c.env.DB.prepare("SELECT so.*, c.name as customer_name, u.name as salesperson_name FROM sales_orders so JOIN customers c ON so.customer_id = c.id JOIN users u ON so.salesperson_id = u.id WHERE so.status = 'WAITING_APPROVAL'").all()).results : [];
  const pendingAdjustments = user.roleName === 'Admin' ? (await c.env.DB.prepare("SELECT a.*, p.part_no, p.name as part_name FROM stock_adjustments a JOIN parts p ON a.part_id = p.id WHERE a.status = 'WAITING_APPROVAL'").all()).results : [];
  const team = user.roleName === 'Admin' ? (await c.env.DB.prepare('SELECT u.id, u.name, u.username, u.monthly_target, r.name as role_name, r.max_discount_pct FROM users u JOIN roles r ON u.role_id = r.id').all()).results : [];
  const auditLogs = user.roleName === 'Admin' ? (await c.env.DB.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100').all()).results : [];

  return c.json({
    settings,
    vouchers,
    gstSummary: {
      outwardTaxable: Math.round(invAgg.sales * 100) / 100,
      outwardGst: Math.round(invAgg.gst * 100) / 100,
      inwardTaxable: Math.round(pbAgg.purch * 100) / 100,
      inwardItc: Math.round(pbAgg.itc * 100) / 100,
      netPayable: Math.round((invAgg.gst - pbAgg.itc) * 100) / 100,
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
});

app.post('/api/accounts', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const body = await c.req.json().catch(() => ({}));
  if (body.action === 'create_voucher') {
    if (!hasPerm(user, 'manage_accounts')) return c.json({ error: 'Forbidden' }, 403);
    const amount = Number(body.amount || 0);
    if (amount <= 0) return c.json({ error: 'Enter the amount' }, 400);
    if (body.voucher_type === 'CT' && body.account_name === body.to_account) return c.json({ error: 'Choose two different accounts' }, 400);
    const vNo = `${body.voucher_type}/26-27/${Math.floor(500 + Math.random() * 499)}`;
    await c.env.DB.prepare(
      'INSERT INTO vouchers (id, voucher_no, voucher_type, voucher_date, party_name, account_name, to_account, amount, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(`v_${Date.now()}`, vNo, String(body.voucher_type), String(body.voucher_date || '2026-12-10'), String(body.party_name || 'Transfer'), String(body.account_name), String(body.to_account || ''), amount, user.name)
      .run();
    return c.json({ ok: true, voucherNo: vNo });
  }
  if (body.action === 'decide_approval') {
    if (!hasPerm(user, 'approve_orders')) return c.json({ error: 'Forbidden' }, 403);
    const next = body.decision === 'APPROVE' ? (body.kind === 'order' ? 'OPEN' : 'POSTED') : 'REJECTED';
    const tbl = body.kind === 'order' ? 'sales_orders' : 'stock_adjustments';
    await c.env.DB.prepare(`UPDATE ${tbl} SET status = ? WHERE id = ?`).bind(next, String(body.id)).run();
    return c.json({ ok: true });
  }
  return c.json({ error: 'Unknown action' }, 400);
});

async function buildD1DailyRecommendations(db: D1Database, user: SessionUser) {
  const recs: Array<{ priority: string; title: string; detail: string; href: string; cta: string }> = [];
  const countQ = async (sql: string) => (await db.prepare(sql).first<{ c: number }>())?.c || 0;

  if (user.roleName === 'Admin') {
    const soW = await countQ("SELECT COUNT(*) as c FROM sales_orders WHERE status = 'WAITING_APPROVAL'");
    const adjW = await countQ("SELECT COUNT(*) as c FROM stock_adjustments WHERE status = 'WAITING_APPROVAL'");
    if (soW + adjW > 0) {
      recs.push({ priority: 'high', title: `Review ${soW + adjW} Pending Approvals`, detail: `${soW} held sales order(s) and ${adjW} stock adjustment(s) need Admin sign-off.`, href: '/admin', cta: 'Review Approvals' });
    }
  }
  const toPick = await countQ("SELECT COUNT(*) as c FROM challans WHERE status = 'TO_PICK'");
  const toInv = await countQ("SELECT COUNT(*) as c FROM challans WHERE status = 'PICKED'");
  const lrPend = await countQ("SELECT COUNT(*) as c FROM invoices WHERE dispatch_status = 'LR_PENDING'");
  if (toPick + toInv + lrPend > 0) {
    recs.push({ priority: 'high', title: `Clear Dispatch Bottleneck (${toPick} Pick · ${toInv} Invoice · ${lrPend} LR)`, detail: 'Convert picked challans to GST invoices and update transporter LR numbers.', href: toPick + toInv > 0 ? '/sales' : '/invoices', cta: toPick + toInv > 0 ? 'Open Challans' : 'Update LR' });
  }
  const outCnt = await countQ('SELECT COUNT(*) as c FROM parts WHERE is_active = 1 AND stock_good = 0');
  const lowCnt = await countQ('SELECT COUNT(*) as c FROM parts WHERE is_active = 1 AND stock_good > 0 AND stock_good <= min_stock');
  if (outCnt + lowCnt > 0) {
    recs.push({ priority: outCnt > 0 ? 'high' : 'medium', title: `Reorder Alert: ${outCnt} Out of Stock, ${lowCnt} Low Stock`, detail: 'Fast-moving Force Motors parts hit minimum threshold. Review suggested PO quantities.', href: '/purchase', cta: 'View Reorder Sheet' });
  }
  if (hasPerm(user, 'manage_purchase') || user.roleName === 'Warehouse staff') {
    const transit = await countQ("SELECT COUNT(*) as c FROM purchase_bills WHERE status = 'IN_TRANSIT'");
    if (transit > 0) recs.push({ priority: 'medium', title: `Inward ${transit} In-Transit Purchase Bill`, detail: 'Stock in transit cannot be billed until GRN inward & freight allocation are completed.', href: '/purchase', cta: 'Process Inward' });
  }
  if (hasPerm(user, 'view_financials') || user.roleName === 'Salesperson') {
    const ov = (await db.prepare('SELECT COUNT(*) as c, COALESCE(SUM(overdue), 0) as amt FROM customers WHERE overdue > 0').first<{ c: number; amt: number }>()) || { c: 0, amt: 0 };
    if (ov.c > 0) recs.push({ priority: 'medium', title: `Follow Up ₹${Math.round(ov.amt).toLocaleString('en-IN')} Overdue (${ov.c} Dealers)`, detail: 'Send payment reminders to unblock credit limits for upcoming orders.', href: '/customers', cta: 'View Overdue' });
  }
  return recs;
}

app.get('/api/ai', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const recommendations = await buildD1DailyRecommendations(c.env.DB, user);
  return c.json({ recommendations });
});

app.post('/api/ai', async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const body = await c.req.json().catch(() => ({}));
  const prompt = String(body.prompt || '').trim();
  const q = prompt.toLowerCase();
  const canFin = hasPerm(user, 'view_financials');

  if (q.includes('today') || q.includes('action') || q.includes('recommend') || q.includes('plan') || q.includes('brief')) {
    const recs = await buildD1DailyRecommendations(c.env.DB, user);
    return c.json({
      reply: `Today's AI Priority Action Plan for ${user.name} (${user.roleName}):\n\n` + recs.map((r, i) => `${i + 1}. [${r.priority.toUpperCase()}] ${r.title}\n   → ${r.detail}`).join('\n\n'),
      data: recs,
    });
  }
  if (q.includes('profit') || q.includes('loss') || q.includes('p&l') || q.includes('margin')) {
    if (!canFin) return c.json({ reply: `Access Denied: Your role (${user.roleName}) cannot view Profit & Loss data.`, denied: true });
    const inv = (await c.env.DB.prepare("SELECT COUNT(*) as c, COALESCE(SUM(taxable_total), 0) as s, COALESCE(SUM(cost_total), 0) as cost FROM invoices WHERE status = 'ACTIVE'").first<{ c: number; s: number; cost: number }>()) || { c: 0, s: 0, cost: 0 };
    const exp = (await c.env.DB.prepare("SELECT COALESCE(SUM(amount), 0) as e FROM vouchers WHERE voucher_type = 'EX'").first<{ e: number }>()) || { e: 0 };
    const gp = inv.s - inv.cost;
    const gm = inv.s > 0 ? ((gp / inv.s) * 100).toFixed(1) : '0.0';
    const np = Math.round(gp - exp.e);
    return c.json({
      reply: `Profit & Loss Intelligence (D1):\n• Gross Sales: ₹${Math.round(inv.s).toLocaleString('en-IN')} (${inv.c} invoices)\n• COGS: ₹${Math.round(inv.cost).toLocaleString('en-IN')}\n• Gross Profit: ₹${Math.round(gp).toLocaleString('en-IN')} (${gm}% margin)\n• Expenses: ₹${Math.round(exp.e).toLocaleString('en-IN')}\n• Net Profit: ${np < 0 ? '−' : ''}₹${Math.abs(np).toLocaleString('en-IN')}`,
    });
  }
  if (q.includes('account') || q.includes('cash') || q.includes('bank') || q.includes('gst') || q.includes('balance') || q.includes('valuation')) {
    if (!canFin) return c.json({ reply: `Access Denied: Your role (${user.roleName}) cannot view accounting ledgers or GST data.`, denied: true });
    const invGst = (await c.env.DB.prepare("SELECT COALESCE(SUM(cgst_total+sgst_total+igst_total), 0) as g FROM invoices WHERE status = 'ACTIVE'").first<{ g: number }>()) || { g: 0 };
    const pbItc = (await c.env.DB.prepare('SELECT COALESCE(SUM(gst_total), 0) as itc FROM purchase_bills').first<{ itc: number }>()) || { itc: 0 };
    const rec = (await c.env.DB.prepare('SELECT COALESCE(SUM(balance), 0) as r, COALESCE(SUM(overdue), 0) as ov FROM customers').first<{ r: number; ov: number }>()) || { r: 0, ov: 0 };
    const pay = (await c.env.DB.prepare('SELECT COALESCE(SUM(balance), 0) as p FROM suppliers').first<{ p: number }>()) || { p: 0 };
    const val = (await c.env.DB.prepare('SELECT COALESCE(SUM(stock_good * avg_cost), 0) as v, COALESCE(SUM(stock_good), 0) as pcs FROM parts WHERE is_active = 1').first<{ v: number; pcs: number }>()) || { v: 0, pcs: 0 };
    const netGst = Math.round(invGst.g - pbItc.itc);
    return c.json({
      reply: `Accounting & GST Summary:\n• Cash & Bank Liquidity: ₹24,88,338\n• Receivables: ₹${Math.round(rec.r).toLocaleString('en-IN')} (₹${Math.round(rec.ov).toLocaleString('en-IN')} overdue)\n• Payables: ₹${Math.round(pay.p).toLocaleString('en-IN')}\n• Inventory Valuation: ₹${Math.round(val.v).toLocaleString('en-IN')} (${val.pcs} pcs)\n• GST: Output ₹${Math.round(invGst.g).toLocaleString('en-IN')} vs ITC ₹${Math.round(pbItc.itc).toLocaleString('en-IN')} → ${netGst >= 0 ? `Payable ₹${netGst.toLocaleString('en-IN')}` : `ITC Credit ₹${Math.abs(netGst).toLocaleString('en-IN')}`}`,
    });
  }
  if (q.includes('overdue') || q.includes('due') || q.includes('collect')) {
    if (!canFin && user.roleName !== 'Salesperson') return c.json({ reply: `Access Denied: Your role (${user.roleName}) cannot view receivables.`, denied: true });
    const ov = await c.env.DB.prepare('SELECT name, city, balance, overdue FROM customers WHERE overdue > 0 ORDER BY overdue DESC').all<Record<string, unknown>>();
    return c.json({
      reply: ov.results.length ? `${ov.results.length} dealers overdue:\n` + ov.results.map((x) => `• ${x.name} (${x.city}): ₹${Number(x.overdue).toLocaleString('en-IN')}`).join('\n') : 'No overdue dealers.',
    });
  }
  const low = await c.env.DB.prepare('SELECT part_no, name, stock_good, min_stock, max_stock, rack_code, rack_row FROM parts WHERE is_active = 1 AND stock_good <= min_stock LIMIT 6').all<Record<string, unknown>>();
  return c.json({
    reply: `Low Stock & Reorder (${low.results.length} parts):\n` + low.results.map((p) => `• ${p.part_no} (${p.name}) — Stock ${p.stock_good} pc (Min ${p.min_stock}, Rack ${p.rack_code}-${p.rack_row})`).join('\n'),
  });
});

export default app;
