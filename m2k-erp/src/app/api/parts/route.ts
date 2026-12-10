import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, hasPerm } from '@/lib/rbac';
import { getDb } from '@/lib/db';

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if ('error' in auth) return auth.error;
  const { user } = auth;
  const db = getDb();

  const brand = req.nextUrl.searchParams.get('brand') || '';
  const category = req.nextUrl.searchParams.get('category') || '';
  const vehicle = req.nextUrl.searchParams.get('vehicle') || '';
  const stockFilter = req.nextUrl.searchParams.get('stock') || '';
  const q = (req.nextUrl.searchParams.get('q') || '').trim();

  const showCost = hasPerm(user, 'view_cost');

  const rows = db
    .prepare(
      `SELECT p.*, b.code as brand_code, b.name as brand_name, c.name as category_name, s.name as supplier_name
       FROM parts p
       JOIN brands b ON p.brand_id = b.id
       JOIN categories c ON p.category_id = c.id
       LEFT JOIN suppliers s ON p.supplier_id = s.id
       WHERE p.is_active = 1
       ORDER BY p.part_no`
    )
    .all() as Array<Record<string, unknown>>;

  const filtered = rows
    .filter((r) => {
      if (brand && r.brand_code !== brand) return false;
      if (category && r.category_id !== category) return false;
      if (vehicle) {
        const vehs = JSON.parse(String(r.vehicles_json || '[]')) as string[];
        if (!vehs.includes(vehicle)) return false;
      }
      if (stockFilter === 'out' && Number(r.stock_good) !== 0) return false;
      if (stockFilter === 'low' && !(Number(r.stock_good) > 0 && Number(r.stock_good) <= Number(r.min_stock))) return false;
      if (stockFilter === 'in' && Number(r.stock_good) <= 0) return false;
      if (q) {
        const ql = q.toLowerCase();
        const hay = `${r.part_no} ${r.name} ${r.oem_nos} ${r.barcode}`.toLowerCase();
        if (!hay.includes(ql)) return false;
      }
      return true;
    })
    .map((r) => ({
      ...r,
      purchase_rate: showCost ? r.purchase_rate : null,
      avg_cost: showCost ? r.avg_cost : null,
      last_cost: showCost ? r.last_cost : null,
      vehicles: JSON.parse(String(r.vehicles_json || '[]')),
    }));

  const brands = db.prepare('SELECT * FROM brands ORDER BY code').all();
  const categories = db.prepare('SELECT * FROM categories ORDER BY parent_group, name').all();
  const vehicles = db.prepare('SELECT * FROM vehicles ORDER BY model').all();

  return NextResponse.json({ parts: filtered, brands, categories, vehicles });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('manage_parts');
  if ('error' in auth) return auth.error;
  const { user } = auth;
  const body = await req.json().catch(() => ({}));

  const partNo = String(body.part_no || '').trim();
  const name = String(body.name || '').trim();
  const brandId = String(body.brand_id || 'B_FORCE');
  const categoryId = String(body.category_id || 'CAT_ENG');
  const supplierId = String(body.supplier_id || 'S1');
  const hsn = String(body.hsn || '87089900').trim();
  const gstPct = Number(body.gst_pct ?? 18);
  const mrp = Number(body.mrp || 0);
  const purchaseRate = Number(body.purchase_rate || 0);
  const companyDisc = Number(body.company_disc_pct ?? 30);
  const minStock = Number(body.min_stock ?? 5);
  const maxStock = Number(body.max_stock ?? 50);
  const rackCode = String(body.rack_code || '1');
  const rackRow = Number(body.rack_row || 1);
  const openingStock = Math.max(0, Math.floor(Number(body.stock_good || 0)));

  if (!partNo || !name) {
    return NextResponse.json({ error: 'Part number and name are needed' }, { status: 400 });
  }
  if (mrp <= 0) {
    return NextResponse.json({ error: 'MRP must be greater than zero' }, { status: 400 });
  }

  const db = getDb();
  const dup = db
    .prepare('SELECT id FROM parts WHERE brand_id = ? AND part_no = ?')
    .get(brandId, partNo);
  if (dup) {
    return NextResponse.json(
      { error: 'This part number already exists for this brand' },
      { status: 409 }
    );
  }

  const id = `P_${Date.now()}`;
  const sku = String(body.sku || `${brandId.replace('B_', '')}-${partNo.slice(-6)}-${Math.floor(Math.random() * 900 + 100)}`);
  const barcode = String(body.barcode || `890${Date.now().toString().slice(-9)}`);
  const netCost = Number((purchaseRate * (1 - companyDisc / 100)).toFixed(2));

  db.exec('BEGIN IMMEDIATE;');
  try {
    db.prepare(`
      INSERT INTO parts (
        id, brand_id, category_id, supplier_id, part_no, sku, oem_nos, barcode, name, hsn, gst_pct,
        mrp, purchase_rate, company_disc_pct, avg_cost, last_cost, unit, master_pack, min_stock, max_stock,
        rack_code, rack_row, stock_good, stock_reserved, stock_transit, stock_damaged, stock_claim, is_active, vehicles_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, 1, ?)
    `).run(
      id, brandId, categoryId, supplierId, partNo, sku, String(body.oem_nos || ''), barcode, name, hsn, gstPct,
      mrp, purchaseRate, companyDisc, netCost, netCost, String(body.unit || 'pc'), Number(body.master_pack || 1),
      minStock, maxStock, rackCode, rackRow, openingStock, JSON.stringify(body.vehicles || ['V_TT'])
    );

    if (openingStock > 0) {
      db.prepare(`
        INSERT INTO stock_movements (id, part_id, move_type, doc_no, rack_loc, qty_in, qty_out, balance_after, created_by, created_at)
        VALUES (?, ?, 'Opening stock', 'OPEN-26', ?, ?, 0, ?, ?, ?)
      `).run(`mv_${Date.now()}`, id, `${rackCode}-${rackRow}`, openingStock, openingStock, user.name, new Date().toISOString());
    }

    db.prepare(
      'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(user.name, 'PART_CREATED', 'Part', id, `Created part ${partNo} (${name})`, new Date().toISOString());

    db.exec('COMMIT;');
  } catch (e) {
    db.exec('ROLLBACK;');
    throw e;
  }

  return NextResponse.json({ ok: true, id });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth('manage_parts');
  if ('error' in auth) return auth.error;
  const { user } = auth;
  const body = await req.json().catch(() => ({}));
  const id = String(body.id || '');
  if (!id) return NextResponse.json({ error: 'Part ID required' }, { status: 400 });

  const db = getDb();
  if (body.action === 'deactivate') {
    db.prepare('UPDATE parts SET is_active = 0 WHERE id = ?').run(id);
    db.prepare(
      'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(user.name, 'PART_DEACTIVATED', 'Part', id, `Stopped using part ${id}`, new Date().toISOString());
    return NextResponse.json({ ok: true });
  }

  if (body.mrp !== undefined) {
    db.prepare('UPDATE parts SET mrp = ?, min_stock = COALESCE(?, min_stock), max_stock = COALESCE(?, max_stock) WHERE id = ?').run(
      Number(body.mrp),
      body.min_stock !== undefined ? Number(body.min_stock) : null,
      body.max_stock !== undefined ? Number(body.max_stock) : null,
      id
    );
    db.prepare(
      'INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(user.name, 'PART_UPDATED', 'Part', id, `Updated MRP/levels for ${id}`, new Date().toISOString());
  }

  return NextResponse.json({ ok: true });
}
