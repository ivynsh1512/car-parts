import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';

const DB_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DB_DIR, 'm2k-erp.sqlite');

declare global {
  // eslint-disable-next-line no-var
  var __m2kDb: DatabaseSync | undefined;
}

export function getDb(): DatabaseSync {
  if (global.__m2kDb) return global.__m2kDb;
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  global.__m2kDb = db;
  return db;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS company_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      state_code TEXT NOT NULL,
      pincode TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      gstin TEXT NOT NULL,
      pan TEXT NOT NULL,
      upi_id TEXT NOT NULL,
      bank_name TEXT NOT NULL,
      bank_account TEXT NOT NULL,
      bank_branch TEXT NOT NULL,
      bank_ifsc TEXT NOT NULL,
      terms TEXT NOT NULL,
      dead_stock_days INTEGER NOT NULL DEFAULT 90,
      slow_stock_days INTEGER NOT NULL DEFAULT 45,
      min_margin_pct REAL NOT NULL DEFAULT 5,
      overdue_hold_days INTEGER NOT NULL DEFAULT 15,
      damage_approval_limit REAL NOT NULL DEFAULT 5000,
      po_approval_limit REAL NOT NULL DEFAULT 200000,
      eway_threshold REAL NOT NULL DEFAULT 50000,
      books_locked_until TEXT DEFAULT '',
      transporters_json TEXT NOT NULL,
      pickers_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS roles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      max_discount_pct REAL NOT NULL DEFAULT 5,
      permissions_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      role_id TEXT NOT NULL REFERENCES roles(id),
      pin_hash TEXT NOT NULL,
      monthly_target REAL NOT NULL DEFAULT 0,
      can_login INTEGER NOT NULL DEFAULT 1,
      avatar_color TEXT NOT NULL DEFAULT '#2563eb'
    );

    CREATE TABLE IF NOT EXISTS brands (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      manufacturer TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      parent_group TEXT NOT NULL,
      name TEXT NOT NULL,
      default_hsn TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id TEXT PRIMARY KEY,
      make TEXT NOT NULL,
      model TEXT NOT NULL,
      vehicle_type TEXT NOT NULL,
      variants_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS racks (
      id TEXT PRIMARY KEY,
      warehouse_id TEXT NOT NULL DEFAULT 'W1',
      code TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      rows_count INTEGER NOT NULL DEFAULT 6
    );

    CREATE TABLE IF NOT EXISTS parts (
      id TEXT PRIMARY KEY,
      brand_id TEXT NOT NULL REFERENCES brands(id),
      category_id TEXT NOT NULL REFERENCES categories(id),
      supplier_id TEXT NOT NULL,
      part_no TEXT NOT NULL,
      sku TEXT NOT NULL UNIQUE,
      oem_nos TEXT DEFAULT '',
      alt_nos TEXT DEFAULT '',
      barcode TEXT NOT NULL,
      name TEXT NOT NULL,
      hsn TEXT NOT NULL,
      gst_pct REAL NOT NULL DEFAULT 18,
      mrp REAL NOT NULL,
      purchase_rate REAL NOT NULL,
      company_disc_pct REAL NOT NULL DEFAULT 30,
      avg_cost REAL NOT NULL,
      last_cost REAL NOT NULL,
      unit TEXT NOT NULL DEFAULT 'pc',
      master_pack INTEGER NOT NULL DEFAULT 1,
      min_stock INTEGER NOT NULL DEFAULT 5,
      max_stock INTEGER NOT NULL DEFAULT 50,
      rack_code TEXT NOT NULL DEFAULT '1',
      rack_row INTEGER NOT NULL DEFAULT 1,
      stock_good INTEGER NOT NULL DEFAULT 0,
      stock_reserved INTEGER NOT NULL DEFAULT 0,
      stock_transit INTEGER NOT NULL DEFAULT 0,
      stock_damaged INTEGER NOT NULL DEFAULT 0,
      stock_claim INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      vehicles_json TEXT NOT NULL DEFAULT '[]',
      UNIQUE(brand_id, part_no)
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      brand_code TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      state_code TEXT NOT NULL,
      gstin TEXT NOT NULL,
      phone TEXT NOT NULL,
      credit_days INTEGER NOT NULL DEFAULT 30,
      balance REAL NOT NULL DEFAULT 0,
      overdue REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      party_code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      customer_type TEXT NOT NULL DEFAULT 'Dealer',
      city TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'Gujarat',
      state_code TEXT NOT NULL DEFAULT '24',
      address TEXT NOT NULL,
      gstin TEXT DEFAULT '',
      owner_whatsapp TEXT NOT NULL,
      accountant_whatsapp TEXT DEFAULT '',
      credit_limit REAL NOT NULL DEFAULT 100000,
      credit_days INTEGER NOT NULL DEFAULT 30,
      salesperson_id TEXT REFERENCES users(id),
      transport TEXT NOT NULL DEFAULT 'Own tempo',
      reminders_on INTEGER NOT NULL DEFAULT 1,
      discounts_json TEXT NOT NULL DEFAULT '{"general":15,"FORCE":15,"JHI":15,"SC":15,"GULF":15}',
      balance REAL NOT NULL DEFAULT 0,
      overdue REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS sales_orders (
      id TEXT PRIMARY KEY,
      doc_no TEXT NOT NULL UNIQUE,
      doc_type TEXT NOT NULL DEFAULT 'SO', -- SO | QUOTE | PROFORMA
      customer_id TEXT NOT NULL REFERENCES customers(id),
      salesperson_id TEXT NOT NULL REFERENCES users(id),
      status TEXT NOT NULL DEFAULT 'OPEN', -- WAITING_APPROVAL | OPEN | CHALLANED | DONE | REJECTED | LOST | CANCELLED
      hold_reason TEXT DEFAULT '',
      transport TEXT DEFAULT '',
      pf_charge REAL NOT NULL DEFAULT 0,
      note TEXT DEFAULT '',
      taxable_total REAL NOT NULL,
      gst_total REAL NOT NULL,
      grand_total REAL NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sales_order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
      part_id TEXT NOT NULL REFERENCES parts(id),
      qty INTEGER NOT NULL,
      challaned_qty INTEGER NOT NULL DEFAULT 0,
      mrp REAL NOT NULL,
      disc_pct REAL NOT NULL,
      gst_pct REAL NOT NULL,
      net_rate REAL NOT NULL,
      line_total REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS challans (
      id TEXT PRIMARY KEY,
      challan_no TEXT NOT NULL UNIQUE,
      order_id TEXT REFERENCES sales_orders(id),
      customer_id TEXT NOT NULL REFERENCES customers(id),
      status TEXT NOT NULL DEFAULT 'TO_PICK', -- TO_PICK | PICKED | INVOICED | CANCELLED
      picker_name TEXT DEFAULT '',
      cartons INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS challan_items (
      id TEXT PRIMARY KEY,
      challan_id TEXT NOT NULL REFERENCES challans(id) ON DELETE CASCADE,
      part_id TEXT NOT NULL REFERENCES parts(id),
      qty INTEGER NOT NULL,
      picked_qty INTEGER NOT NULL DEFAULT 0,
      mrp REAL NOT NULL,
      disc_pct REAL NOT NULL,
      gst_pct REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      invoice_no TEXT NOT NULL UNIQUE,
      series TEXT NOT NULL DEFAULT 'M', -- M | L
      challan_id TEXT REFERENCES challans(id),
      customer_id TEXT NOT NULL REFERENCES customers(id),
      salesperson_id TEXT NOT NULL REFERENCES users(id),
      invoice_date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      taxable_total REAL NOT NULL,
      cgst_total REAL NOT NULL,
      sgst_total REAL NOT NULL,
      igst_total REAL NOT NULL,
      pf_charge REAL NOT NULL DEFAULT 0,
      round_off REAL NOT NULL DEFAULT 0,
      grand_total REAL NOT NULL,
      paid_amount REAL NOT NULL DEFAULT 0,
      cost_total REAL NOT NULL DEFAULT 0,
      irn_no TEXT DEFAULT '',
      ack_no TEXT DEFAULT '',
      irn_locked INTEGER NOT NULL DEFAULT 0,
      dispatch_status TEXT NOT NULL DEFAULT 'CHECK_PACK', -- CHECK_PACK | LR_PENDING | ON_THE_WAY | DELIVERED
      transport TEXT DEFAULT '',
      lr_no TEXT DEFAULT '',
      cartons INTEGER NOT NULL DEFAULT 1,
      edit_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE'
    );

    CREATE TABLE IF NOT EXISTS invoice_items (
      id TEXT PRIMARY KEY,
      invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      part_id TEXT NOT NULL REFERENCES parts(id),
      qty INTEGER NOT NULL,
      mrp REAL NOT NULL,
      disc_pct REAL NOT NULL,
      gst_pct REAL NOT NULL,
      taxable_amount REAL NOT NULL,
      gst_amount REAL NOT NULL,
      line_total REAL NOT NULL,
      cost_amount REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS purchase_bills (
      id TEXT PRIMARY KEY,
      our_no TEXT NOT NULL UNIQUE,
      supplier_bill_no TEXT NOT NULL,
      supplier_id TEXT NOT NULL REFERENCES suppliers(id),
      bill_date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      transport TEXT DEFAULT '',
      lr_no TEXT DEFAULT '',
      disc_pct REAL NOT NULL DEFAULT 30,
      taxable_total REAL NOT NULL,
      gst_total REAL NOT NULL,
      grand_total REAL NOT NULL,
      paid_amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'IN_TRANSIT', -- IN_TRANSIT | INWARD_DONE
      freight_cost REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS purchase_bill_items (
      id TEXT PRIMARY KEY,
      bill_id TEXT NOT NULL REFERENCES purchase_bills(id) ON DELETE CASCADE,
      part_id TEXT NOT NULL REFERENCES parts(id),
      qty INTEGER NOT NULL,
      received_good INTEGER NOT NULL DEFAULT 0,
      claim_qty INTEGER NOT NULL DEFAULT 0,
      rate REAL NOT NULL,
      disc_pct REAL NOT NULL,
      gst_pct REAL NOT NULL,
      net_rate REAL NOT NULL,
      landed_cost REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS supplier_claims (
      id TEXT PRIMARY KEY,
      claim_no TEXT NOT NULL UNIQUE,
      bill_id TEXT NOT NULL REFERENCES purchase_bills(id),
      supplier_id TEXT NOT NULL REFERENCES suppliers(id),
      part_id TEXT NOT NULL REFERENCES parts(id),
      qty INTEGER NOT NULL,
      reason TEXT NOT NULL,
      value_amount REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING', -- PENDING | SETTLED
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stock_adjustments (
      id TEXT PRIMARY KEY,
      adj_no TEXT NOT NULL UNIQUE,
      part_id TEXT NOT NULL REFERENCES parts(id),
      adj_type TEXT NOT NULL, -- MARK_DAMAGED | STOCK_LESS | STOCK_MORE | DAMAGED_TO_GOOD | SCRAP_DAMAGED
      qty INTEGER NOT NULL,
      reason TEXT NOT NULL,
      value_amount REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'POSTED', -- WAITING_APPROVAL | POSTED | REJECTED
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id TEXT PRIMARY KEY,
      part_id TEXT NOT NULL REFERENCES parts(id),
      move_type TEXT NOT NULL,
      doc_no TEXT NOT NULL,
      rack_loc TEXT NOT NULL,
      qty_in INTEGER NOT NULL DEFAULT 0,
      qty_out INTEGER NOT NULL DEFAULT 0,
      balance_after INTEGER NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS warranty_claims (
      id TEXT PRIMARY KEY,
      claim_no TEXT NOT NULL UNIQUE,
      customer_id TEXT NOT NULL REFERENCES customers(id),
      supplier_id TEXT NOT NULL REFERENCES suppliers(id),
      part_id TEXT NOT NULL REFERENCES parts(id),
      qty INTEGER NOT NULL DEFAULT 1,
      issue TEXT NOT NULL,
      stage TEXT NOT NULL DEFAULT 'NEW', -- NEW | TO_SEND | WITH_SUPPLIER | CLOSED
      resolution TEXT DEFAULT '',
      amount REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vouchers (
      id TEXT PRIMARY KEY,
      voucher_no TEXT NOT NULL UNIQUE,
      voucher_type TEXT NOT NULL, -- RC | PY | EX | CT | JV | DN | CN | RF
      voucher_date TEXT NOT NULL,
      party_name TEXT NOT NULL,
      account_name TEXT NOT NULL,
      to_account TEXT DEFAULT '',
      amount REAL NOT NULL,
      gst_amount REAL NOT NULL DEFAULT 0,
      ref_no TEXT DEFAULT '',
      note TEXT DEFAULT '',
      reconciled INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_name TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}
