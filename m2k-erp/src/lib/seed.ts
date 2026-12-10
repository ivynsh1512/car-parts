import { getDb } from './db';
import { hashPin } from './auth';

export function ensureSeeded() {
  const db = getDb();
  const existing = db.prepare('SELECT id FROM company_settings WHERE id = 1').get();
  if (existing) return;

  db.exec('BEGIN IMMEDIATE;');
  try {
    db.prepare(`
      INSERT INTO company_settings (
        id, name, tagline, address, city, state, state_code, pincode, phone, email,
        gstin, pan, upi_id, bank_name, bank_account, bank_branch, bank_ifsc, terms,
        dead_stock_days, slow_stock_days, min_margin_pct, overdue_hold_days,
        damage_approval_limit, po_approval_limit, eway_threshold, books_locked_until,
        transporters_json, pickers_json
      ) VALUES (
        1, 'M2K ENTERPRISES', 'Force Motors spare parts',
        'Relief Road, Zakaria Masjid Street', 'Ahmedabad', 'Gujarat', '24', '380004',
        '9825962000, 9925140829', 'm2kspares@gmail.com',
        '24BUSPS1823E1ZI', 'BUSPS1823E', 'm2korder@okicici',
        'BANK OF BARODA', '77960200003697', 'Relief Road Ahmedabad', 'BARB0VJRELI',
        '1. Goods once sold will not be taken back without prior approval.\n2. Interest @ 18% p.a. will be charged after due date.\n3. Subject to Ahmedabad Jurisdiction only.\n4. E. & O.E.',
        90, 45, 5, 15, 5000, 200000, 50000, '',
        ?, ?
      )
    `).run(
      JSON.stringify([
        'JK Transport Co.',
        'VRL Logistics',
        'Shree Maruti Courier',
        'Patel Roadways',
        'Gati',
        'Own tempo',
      ]),
      JSON.stringify(['Ramesh', 'Suresh', 'Bharat', 'Dinesh', 'Mukesh'])
    );

    const roleDefs = [
      {
        id: 'r_admin',
        name: 'Admin',
        maxDisc: 100,
        perms: {
          view_financials: true, view_cost: true, create_sales: true, edit_invoices: true,
          approve_orders: true, manage_picking: true, manage_parts: true, manage_stock: true,
          approve_adjustments: true, manage_purchase: true, manage_customers: true,
          manage_accounts: true, manage_gst: true, lock_books: true, manage_admin: true,
        },
      },
      {
        id: 'r_acct',
        name: 'Accountant',
        maxDisc: 10,
        perms: {
          view_financials: true, view_cost: true, create_sales: true, edit_invoices: true,
          approve_orders: false, manage_picking: true, manage_parts: false, manage_stock: false,
          approve_adjustments: false, manage_purchase: true, manage_customers: true,
          manage_accounts: true, manage_gst: true, lock_books: false, manage_admin: false,
        },
      },
      {
        id: 'r_sales',
        name: 'Salesperson',
        maxDisc: 5,
        perms: {
          view_financials: false, view_cost: false, create_sales: true, edit_invoices: false,
          approve_orders: false, manage_picking: false, manage_parts: false, manage_stock: false,
          approve_adjustments: false, manage_purchase: false, manage_customers: true,
          manage_accounts: false, manage_gst: false, lock_books: false, manage_admin: false,
        },
      },
      {
        id: 'r_wh',
        name: 'Warehouse staff',
        maxDisc: 0,
        perms: {
          view_financials: false, view_cost: false, create_sales: false, edit_invoices: false,
          approve_orders: false, manage_picking: true, manage_parts: true, manage_stock: true,
          approve_adjustments: false, manage_purchase: false, manage_customers: false,
          manage_accounts: false, manage_gst: false, lock_books: false, manage_admin: false,
        },
      },
      {
        id: 'r_purch',
        name: 'Purchase manager',
        maxDisc: 5,
        perms: {
          view_financials: false, view_cost: true, create_sales: false, edit_invoices: false,
          approve_orders: false, manage_picking: true, manage_parts: true, manage_stock: false,
          approve_adjustments: false, manage_purchase: true, manage_customers: false,
          manage_accounts: false, manage_gst: false, lock_books: false, manage_admin: false,
        },
      },
    ];

    const insertRole = db.prepare(
      'INSERT INTO roles (id, name, max_discount_pct, permissions_json) VALUES (?, ?, ?, ?)'
    );
    for (const r of roleDefs) {
      insertRole.run(r.id, r.name, r.maxDisc, JSON.stringify(r.perms));
    }

    const users = [
      { id: 'u1', name: 'Admin', username: 'admin', roleId: 'r_admin', pin: '1111', target: 0, color: '#4f46e5' },
      { id: 'u2', name: 'Account', username: 'account', roleId: 'r_acct', pin: '2222', target: 0, color: '#0284c7' },
      { id: 'u3', name: 'Jignesh', username: 'jignesh', roleId: 'r_sales', pin: '3333', target: 600000, color: '#059669' },
      { id: 'u4', name: 'Mahesh', username: 'mahesh', roleId: 'r_wh', pin: '4444', target: 0, color: '#d97706' },
      { id: 'u5', name: 'Ketan', username: 'ketan', roleId: 'r_purch', pin: '5555', target: 0, color: '#7c3aed' },
      { id: 'u6', name: 'Vipul', username: 'vipul', roleId: 'r_sales', pin: '6666', target: 500000, color: '#0d9488' },
    ];
    const insertUser = db.prepare(
      'INSERT INTO users (id, name, username, role_id, pin_hash, monthly_target, can_login, avatar_color) VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
    );
    for (const u of users) {
      insertUser.run(u.id, u.name, u.username, u.roleId, hashPin(u.pin), u.target, u.color);
    }

    const brands = [
      ['B_FORCE', 'FORCE', 'Force Motors Genuine', 'Force Motors Ltd'],
      ['B_JHI', 'JHI', 'JHI Precision', 'JHI Auto Components'],
      ['B_SC', 'SC', 'SC Spares', 'SC Automotive'],
      ['B_GULF', 'GULF', 'Gulf Oil', 'Gulf Oil Lubricants India'],
    ];
    for (const b of brands) {
      db.prepare('INSERT INTO brands (id, code, name, manufacturer) VALUES (?, ?, ?, ?)').run(...b);
    }

    const categories = [
      ['CAT_ENG', 'Engine', 'Engine parts', '84099990'],
      ['CAT_GB', 'Transmission', 'Gearbox and clutch', '87089300'],
      ['CAT_BRK', 'Chassis', 'Brakes', '87083000'],
      ['CAT_BODY', 'Body', 'Body and cabin', '87082900'],
      ['CAT_COOL', 'Engine', 'Fuel, air and cooling', '84145990'],
      ['CAT_ELEC', 'Electrical', 'Electrical & starter', '85114000'],
      ['CAT_SUSP', 'Chassis', 'Suspension and steering', '87088000'],
      ['CAT_OIL', 'Consumables', 'Oil, tools and fluids', '27101990'],
    ];
    for (const c of categories) {
      db.prepare('INSERT INTO categories (id, parent_group, name, default_hsn) VALUES (?, ?, ?, ?)').run(...c);
    }

    const vehicles = [
      ['V_TT', 'Force Motors', 'Traveller', 'Commercial Van / Ambulance', JSON.stringify(['T1', 'T2', 'BS4', 'BS6'])],
      ['V_URB', 'Force Motors', 'Urbania', 'Premium Van', JSON.stringify(['BS6', '10S', '13S', '17S'])],
      ['V_TRX', 'Force Motors', 'Trax', 'MUV / Cruiser', JSON.stringify(['Cruiser', 'Toofan', 'BS4', 'BS6'])],
      ['V_GUR', 'Force Motors', 'Gurkha', '4x4 Off-Road', JSON.stringify(['3-Door', '5-Door', 'BS6'])],
      ['V_BAL', 'Force Motors', 'Balwan tractor', 'Tractor', JSON.stringify(['400', '450', '500'])],
      ['V_MAT', 'Force Motors', 'Matador', 'Legacy LCV', JSON.stringify(['F305', 'F307'])],
    ];
    for (const v of vehicles) {
      db.prepare('INSERT INTO vehicles (id, make, model, vehicle_type, variants_json) VALUES (?, ?, ?, ?, ?)').run(...v);
    }

    const rackSpecs = [
      ['R1', '1', 'Engine & Bearings'], ['R2', '2', 'Cooling & Fans'], ['R3', '3', 'Clutch & Gearbox'],
      ['R4', '4', 'Brakes & Shoes'], ['R5', '5', 'Suspension & Bushes'], ['R6', '6', 'Electrical & Starters'],
      ['R7', '7', 'Filters & Hoses'], ['R8', '8', 'Body Panels'], ['R9', '9', 'Tractor & Hydraulics'],
      ['R10', '10', 'Oils & Lubricants'], ['RWR', 'WR', 'Wall Rack (Bulky Seats & Assemblies)'],
    ];
    for (const r of rackSpecs) {
      db.prepare('INSERT INTO racks (id, code, label, rows_count) VALUES (?, ?, ?, 6)').run(...r);
    }

    const suppliers = [
      ['S1', 'Force Motors Ltd, Pithampur', 'FORCE', 'Pithampur', 'Madhya Pradesh', '23', '23ABCDE1037F1Z1', '9826011223', 30, 1207657, 120644],
      ['S2', 'JHI supplier', 'JHI', 'Rajkot', 'Gujarat', '24', '24ABCDE4411K1Z5', '9825199001', 30, 0, 0],
      ['S3', 'SC supplier', 'SC', 'Ahmedabad', 'Gujarat', '24', '24ABCDE5522M1Z2', '9825088776', 21, 0, 0],
      ['S4', 'Gulf Oil depot', 'GULF', 'Vadodara', 'Gujarat', '24', '24ABCDE9988P1Z9', '9824077665', 15, 0, 0],
    ];
    for (const s of suppliers) {
      db.prepare(
        'INSERT INTO suppliers (id, name, brand_code, city, state, state_code, gstin, phone, credit_days, balance, overdue) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(...s);
    }

    const parts = [
      ['P0483', 'B_FORCE', 'CAT_BODY', 'S1', 'A000026050470', 'FRC-SEAT-0470', '26050470', '890003824877', 'FORCE FOLDING SEAT FOR AMBL.', '94012000', 18, 1422, 1151, 30, 811.74, 805.70, 'pc', 1, 14, 65, 'WR', 2, 55, 0, 0, 0, 0, ['V_TT', 'V_URB']],
      ['P0484', 'B_FORCE', 'CAT_COOL', 'S1', 'A000042009923', 'FRC-FAN-9923', '42009923', '890003824878', 'FORCE RADIATOR FAN 6 BLADES-AS MOULDED', '84145990', 18, 410, 320, 30, 224.50, 224.00, 'pc', 5, 25, 150, '2', 1, 142, 10, 20, 0, 0, ['V_TT', 'V_TRX']],
      ['P0485', 'B_FORCE', 'CAT_ELEC', 'S1', 'A000024021142', 'FRC-BRK-1142', '24021142', '890003824879', 'FORCE FIXING BRACKET ASSLY. FOR 6M14 STARTER.', '85119000', 18, 860, 690, 30, 483.00, 483.00, 'pc', 2, 15, 80, '6', 3, 44, 5, 0, 1, 0, ['V_TT', 'V_TRX', 'V_GUR']],
      ['P0486', 'B_FORCE', 'CAT_ENG', 'S1', 'A000041800044', 'FRC-PRS-0044', '41800044', '890003824880', 'FORCE PRESSURE PIECE W/ BUSH OM', '84099990', 18, 395, 315, 30, 220.50, 220.50, 'pc', 10, 20, 120, '1', 2, 96, 0, 0, 0, 0, ['V_TT', 'V_TRX', 'V_MAT']],
      ['P0487', 'B_FORCE', 'CAT_ENG', 'S1', 'A000040114282', 'FRC-CRK-4282', '40114282', '890003824881', 'FORCE OM616 CRANKSHAFT MAIN BEARING SET 10 Ps', '84833000', 18, 815, 650, 30, 455.00, 455.00, 'set', 1, 10, 60, '1', 1, 38, 4, 0, 0, 0, ['V_TT', 'V_TRX', 'V_MAT']],
      ['P0488', 'B_FORCE', 'CAT_GB', 'S1', 'A000023525782', 'FRC-LCK-5782', '23525782', '890003824882', "FORCE LOCK RING (R307) MC'ED", '87089900', 18, 345, 275, 30, 192.50, 192.50, 'pc', 10, 30, 150, '3', 4, 118, 0, 0, 0, 0, ['V_TT', 'V_TRX']],
      ['P0489', 'B_FORCE', 'CAT_SUSP', 'S1', 'A000053060792', 'FRC-BSH-0792', '53060792', '890003824883', 'FORCE BEARING BUSH', '87088000', 18, 365, 290, 30, 203.00, 203.00, 'pc', 10, 25, 120, '5', 2, 8, 0, 40, 0, 0, ['V_TT', 'V_GUR']],
      ['P0490', 'B_FORCE', 'CAT_BODY', 'S1', 'A000025051852', 'FRC-SEAT-1852', '25051852', '890003824884', 'FORCE CO-DRIVER SEAT ASSY', '94012000', 18, 2380, 1900, 30, 1330.00, 1330.00, 'pc', 1, 5, 25, 'WR', 1, 12, 0, 0, 0, 0, ['V_TT', 'V_URB']],
      ['P0491', 'B_FORCE', 'CAT_BRK', 'S1', 'A000000140012', 'FRC-BRK-0012', '00140012', '890003824885', 'FORCE FRONT BRAKE PAD SET', '87083000', 18, 85, 65, 30, 45.50, 45.50, 'set', 5, 20, 100, '4', 1, 0, 0, 120, 2, 0, ['V_TT', 'V_TRX', 'V_GUR']],
      ['P0492', 'B_FORCE', 'CAT_GB', 'S1', 'A000020140352', 'FRC-CLT-0352', '20140352', '890003824886', 'FORCE CLUTCH RELEASE BEARING ASSY', '87089300', 18, 1790, 1450, 28, 1272.50, 1272.50, 'pc', 1, 8, 40, '3', 2, 16, 2, 0, 0, 0, ['V_TT', 'V_URB', 'V_GUR']],
      ['P0493', 'B_JHI', 'CAT_SUSP', 'S2', 'JHI-4410-BJ', 'JHI-BJ-4410', '40100991', '890003824887', 'JHI LOWER BALL JOINT KIT TRAX', '87089900', 18, 920, 710, 25, 532.50, 532.50, 'kit', 1, 10, 40, '5', 3, 22, 0, 0, 0, 0, ['V_TRX', 'V_GUR']],
      ['P0494', 'B_SC', 'CAT_COOL', 'S3', 'SC-9012-FLT', 'SC-FLT-9012', '61609200', '890003824888', 'SC OIL FILTER SPIN-ON OM616', '84212300', 18, 260, 195, 25, 146.25, 146.25, 'pc', 20, 40, 200, '7', 1, 4, 0, 90, 0, 0, ['V_TT', 'V_TRX', 'V_BAL']],
      ['P0495', 'B_GULF', 'CAT_OIL', 'S4', 'GULF-15W40-5L', 'GLF-15W40-5L', 'GLF1540', '890003824889', 'GULF SUPERFLEET TURBO PLUS 15W-40 5L', '27101990', 18, 1850, 1480, 22, 1154.40, 1154.40, 'can', 4, 12, 60, '10', 1, 28, 0, 0, 0, 0, ['V_TT', 'V_URB', 'V_TRX', 'V_BAL']],
      ['P0496', 'B_FORCE', 'CAT_ENG', 'S1', 'A000004505552', 'FRC-GSK-5552', '04505552', '890003824890', 'FORCE CYLINDER HEAD GASKET OM616', '84841090', 18, 640, 510, 30, 357.00, 357.00, 'pc', 5, 15, 70, '1', 3, 2, 0, 0, 0, 0, ['V_TT', 'V_TRX', 'V_MAT']],
    ];
    const insertPart = db.prepare(`
      INSERT INTO parts (
        id, brand_id, category_id, supplier_id, part_no, sku, oem_nos, barcode, name, hsn, gst_pct,
        mrp, purchase_rate, company_disc_pct, avg_cost, last_cost, unit, master_pack, min_stock, max_stock,
        rack_code, rack_row, stock_good, stock_reserved, stock_transit, stock_damaged, stock_claim, is_active, vehicles_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);
    for (const p of parts) {
      insertPart.run(
        p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8], p[9], p[10],
        p[11], p[12], p[13], p[14], p[15], p[16], p[17], p[18], p[19],
        p[20], p[21], p[22], p[23], p[24], p[25], p[26], JSON.stringify(p[27])
      );
    }

    const customers = [
      ['C01', 'S25001', 'Cash sale', 'Retailer', 'Ahmedabad', 'Gujarat', '24', 'Counter Sale', '', '9999900000', '', 0, 0, 'u3', 'Own tempo', 0, '{"general":0,"FORCE":0,"JHI":0,"SC":0,"GULF":0}', 0, 0],
      ['C02', 'S25002', 'Sardar Travels', 'Fleet', 'Ahmedabad', 'Gujarat', '24', 'Naroda Highway', '24ABCDE1101F1Z2', '5550020101', '5550020102', 150000, 30, 'u6', 'Own tempo', 1, '{"general":10,"FORCE":10,"JHI":12,"SC":12,"GULF":8}', 30000, 16154],
      ['C09', 'S25009', 'Sorath Auto Traders', 'Dealer', 'Junagadh', 'Gujarat', '24', 'Station Road, Junagadh', '24ABCDE2036F1Z8', '5550020204', '5550020205', 400000, 30, 'u3', 'Patel Roadways', 1, '{"general":17,"FORCE":18,"JHI":17,"SC":17,"GULF":17}', 174352, 0],
      ['C10', 'S25010', 'New Bharat Automobiles', 'Dealer', 'Rajkot', 'Gujarat', '24', 'Gondal Road, Rajkot', '24ABCDE3099G1Z4', '5550020301', '', 300000, 30, 'u3', 'VRL Logistics', 1, '{"general":15,"FORCE":16,"JHI":15,"SC":15,"GULF":12}', 124500, 34200],
      ['C11', 'S25011', 'Krishna Auto House', 'Distributor', 'Surat', 'Gujarat', '24', 'Udhna Darwaja, Surat', '24ABCDE4088H1Z1', '5550020401', '', 500000, 30, 'u6', 'JK Transport Co.', 1, '{"general":18,"FORCE":18,"JHI":18,"SC":18,"GULF":15}', 215800, 0],
      ['C12', 'S25012', 'Mahavir Auto Stores', 'Retailer', 'Vadodara', 'Gujarat', '24', 'Raopura, Vadodara', '24ABCDE5077J1Z6', '5550020501', '', 150000, 21, 'u3', 'Shree Maruti Courier', 1, '{"general":14,"FORCE":14,"JHI":15,"SC":15,"GULF":10}', 48900, 12400],
      ['C13', 'S25013', 'Balaji Car Accessories', 'Workshop', 'Mehsana', 'Gujarat', '24', 'Modhera Cross Road', '24ABCDE6066K1Z3', '5550020601', '', 50000, 15, 'u6', 'Own tempo', 1, '{"general":12,"FORCE":12,"JHI":12,"SC":12,"GULF":10}', 54200, 18900],
      ['C14', 'S25014', 'Khodiyar Spares', 'Retailer', 'Bhavnagar', 'Gujarat', '24', 'Chitra GIDC, Bhavnagar', '24ABCDE7055L1Z9', '5550020701', '', 100000, 21, 'u6', 'Patel Roadways', 1, '{"general":15,"FORCE":15,"JHI":15,"SC":15,"GULF":12}', 28400, 0],
    ];
    const insertCust = db.prepare(`
      INSERT INTO customers (
        id, party_code, name, customer_type, city, state, state_code, address, gstin,
        owner_whatsapp, accountant_whatsapp, credit_limit, credit_days, salesperson_id,
        transport, reminders_on, discounts_json, balance, overdue
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of customers) {
      insertCust.run(...c);
    }

    // Sales orders (2 waiting approval, 2 open ready)
    db.prepare(`
      INSERT INTO sales_orders (id, doc_no, doc_type, customer_id, salesperson_id, status, hold_reason, transport, pf_charge, note, taxable_total, gst_total, grand_total, created_at)
      VALUES
      ('so5', 'SO/26-27/0005', 'SO', 'C14', 'u6', 'WAITING_APPROVAL', 'Extra discount 9% is above the 5% limit', 'Patel Roadways', 0, 'Urgent', 683.90, 123.10, 807, '2026-12-10T10:05:00'),
      ('so6', 'SO/26-27/0006', 'SO', 'C13', 'u6', 'WAITING_APPROVAL', 'Bills overdue and credit limit crossed', 'Own tempo', 0, '', 638.14, 114.86, 753, '2026-12-10T10:40:00'),
      ('so4', 'SO/26-27/0004', 'SO', 'C11', 'u6', 'OPEN', '', 'JK Transport Co.', 0, 'Standard dispatch', 10845.76, 1952.24, 12798, '2026-12-10T09:15:00'),
      ('qt2', 'QT/26-27/0002', 'QUOTE', 'C02', 'u3', 'OPEN', '', 'Own tempo', 0, 'Ambulance fleet quote', 2169.15, 390.45, 2560, '2026-12-09T15:30:00')
    `).run();

    db.prepare(`
      INSERT INTO sales_order_items (id, order_id, part_id, qty, challaned_qty, mrp, disc_pct, gst_pct, net_rate, line_total)
      VALUES
      ('soi1', 'so5', 'P0484', 2, 0, 410, 9, 18, 373.10, 746.20),
      ('soi2', 'so6', 'P0485', 1, 0, 860, 12, 18, 756.80, 756.80),
      ('soi3', 'so4', 'P0483', 10, 0, 1422, 18, 18, 1166.04, 11660.40),
      ('soi4', 'qt2', 'P0483', 2, 0, 1422, 10, 18, 1279.80, 2559.60)
    `).run();

    // Challans
    db.prepare(`
      INSERT INTO challans (id, challan_no, order_id, customer_id, status, picker_name, cartons, created_at)
      VALUES
      ('dc1', 'M/26-27/02288', 'so4', 'C12', 'TO_PICK', '', 1, '2026-12-10T11:00:00'),
      ('dc2', 'M/26-27/02289', 'so4', 'C10', 'PICKED', 'Ramesh', 2, '2026-12-10T09:30:00')
    `).run();
    db.prepare(`
      INSERT INTO challan_items (id, challan_id, part_id, qty, picked_qty, mrp, disc_pct, gst_pct)
      VALUES
      ('dci1', 'dc1', 'P0484', 10, 0, 410, 14, 18),
      ('dci2', 'dc1', 'P0488', 15, 0, 345, 14, 18),
      ('dci3', 'dc2', 'P0485', 5, 5, 860, 16, 18)
    `).run();

    // Invoices
    db.prepare(`
      INSERT INTO invoices (
        id, invoice_no, series, challan_id, customer_id, salesperson_id, invoice_date, due_date,
        taxable_total, cgst_total, sgst_total, igst_total, pf_charge, round_off, grand_total,
        paid_amount, cost_total, irn_no, ack_no, irn_locked, dispatch_status, transport, lr_no, cartons, edit_count
      ) VALUES
      ('inv1', 'M/26-27/02287', 'M', NULL, 'C12', 'u3', '2026-12-10', '2026-12-31', 1143.22, 102.89, 102.89, 0, 0, 0, 1349, 0, 910, '', '', 0, 'LR_PENDING', 'Shree Maruti Courier', '', 1, 0),
      ('inv2', 'M/26-27/02286', 'M', NULL, 'C09', 'u3', '2026-12-10', '2026-01-09', 10734.75, 966.13, 966.12, 0, 0, 0, 12667, 0, 8650, '', '', 0, 'LR_PENDING', 'Patel Roadways', '', 2, 0),
      ('inv3', 'M/26-27/02285', 'M', NULL, 'C10', 'u3', '2026-12-10', '2026-01-09', 7586.44, 682.78, 682.78, 0, 0, 0, 8952, 0, 6100, '', '', 0, 'ON_THE_WAY', 'VRL Logistics', 'LR401889', 1, 0),
      ('inv4', 'L/26-27/00286', 'L', NULL, 'C01', 'u6', '2026-12-10', '2026-12-10', 5459.32, 491.34, 491.34, 0, 0, 0, 6442, 6442, 4398, '', '', 0, 'DELIVERED', 'Counter', '', 1, 0),
      ('inv5', 'M/26-27/02282', 'M', NULL, 'C10', 'u6', '2026-12-09', '2026-01-08', 15383.05, 1384.47, 1384.48, 0, 0, 0, 18152, 0, 12450, 'DEMO-IRN-2166', '12501166', 1, 'ON_THE_WAY', 'VRL Logistics', 'L401623', 3, 2)
    `).run();

    db.prepare(`
      INSERT INTO invoice_items (id, invoice_id, part_id, qty, mrp, disc_pct, gst_pct, taxable_amount, gst_amount, line_total, cost_amount)
      VALUES
      ('ii1', 'inv1', 'P0486', 4, 395, 14, 18, 1143.22, 205.78, 1349, 882),
      ('ii2', 'inv2', 'P0483', 11, 1422, 18, 18, 10734.75, 1932.25, 12667, 8929),
      ('ii3', 'inv3', 'P0487', 13, 815, 15, 18, 7586.44, 1365.56, 8952, 5915),
      ('ii4', 'inv4', 'P0495', 4, 1850, 13, 18, 5459.32, 982.68, 6442, 4617),
      ('ii5', 'inv5', 'P0490', 9, 2380, 15, 18, 15383.05, 2768.95, 18152, 11970)
    `).run();

    // Purchase bills (1 in-transit, 1 inward done)
    db.prepare(`
      INSERT INTO purchase_bills (id, our_no, supplier_bill_no, supplier_id, bill_date, due_date, transport, lr_no, disc_pct, taxable_total, gst_total, grand_total, paid_amount, status, freight_cost, created_at)
      VALUES
      ('pb1', 'PB/26-27/0073', '3251033902', 'S1', '2026-12-07', '2027-01-06', 'Patel Roadways', 'LR55210', 30, 22204, 3996.72, 26201, 0, 'IN_TRANSIT', 0, '2026-12-07T14:00:00'),
      ('pb2', 'PB/26-27/0072', '3251031416', 'S1', '2026-12-05', '2027-01-04', 'VRL Logistics', 'LR70290', 30, 88400, 15912, 104312, 50000, 'INWARD_DONE', 1400, '2026-12-05T12:00:00')
    `).run();

    db.prepare(`
      INSERT INTO purchase_bill_items (id, bill_id, part_id, qty, received_good, claim_qty, rate, disc_pct, gst_pct, net_rate, landed_cost)
      VALUES
      ('pbi1', 'pb1', 'P0491', 120, 0, 0, 65, 30, 18, 45.50, 45.50),
      ('pbi2', 'pb1', 'P0489', 40, 0, 0, 290, 30, 18, 203.00, 203.00),
      ('pbi3', 'pb1', 'P0484', 20, 0, 0, 320, 30, 18, 224.00, 224.00),
      ('pbi4', 'pb2', 'P0483', 50, 50, 0, 1151, 30, 18, 805.70, 811.74)
    `).run();

    // Supplier Claims
    db.prepare(`
      INSERT INTO supplier_claims (id, claim_no, bill_id, supplier_id, part_id, qty, reason, value_amount, status, created_at)
      VALUES
      ('clm1', 'CLM/26-27/0009', 'pb2', 'S1', 'P0491', 2, 'Short received on GRN', 91, 'PENDING', '2026-12-07T16:00:00'),
      ('clm2', 'CLM/26-27/0008', 'pb2', 'S1', 'P0485', 1, 'Broken bracket in transit', 483, 'PENDING', '2026-12-06T11:30:00')
    `).run();

    // Stock Adjustments (1 waiting approval)
    db.prepare(`
      INSERT INTO stock_adjustments (id, adj_no, part_id, adj_type, qty, reason, value_amount, status, created_by, created_at)
      VALUES
      ('adj4', 'ADJ/26-27/0004', 'P0492', 'STOCK_LESS', 2, 'Not found in rack during check', 2545, 'WAITING_APPROVAL', 'Mahesh', '2026-12-10T09:20:00'),
      ('adj3', 'ADJ/26-27/0003', 'P0486', 'MARK_DAMAGED', 1, 'Rust on bush edge', 220.50, 'POSTED', 'Mahesh', '2026-12-08T14:10:00')
    `).run();

    // Stock Movements
    db.prepare(`
      INSERT INTO stock_movements (id, part_id, move_type, doc_no, rack_loc, qty_in, qty_out, balance_after, created_by, created_at)
      VALUES
      ('mv1', 'P0483', 'Sale', 'M/26-27/02286', 'WR-2', 0, 11, 55, 'Jignesh', '2026-12-10T11:15:00'),
      ('mv2', 'P0495', 'Sale', 'L/26-27/00286', '10-1', 0, 4, 28, 'Vipul', '2026-12-10T10:30:00'),
      ('mv3', 'P0483', 'Inward', 'GRN/26-27/0072', 'WR-2', 50, 0, 66, 'Mahesh', '2026-12-05T15:00:00')
    `).run();

    // Warranty Claims
    db.prepare(`
      INSERT INTO warranty_claims (id, claim_no, customer_id, supplier_id, part_id, qty, issue, stage, resolution, amount, created_at)
      VALUES
      ('wc5', 'WC/26-27/0005', 'C09', 'S1', 'P0485', 1, 'Bracket crack under 6-month warranty', 'NEW', '', 483, '2026-12-09T12:00:00'),
      ('wc3', 'WC/26-27/0003', 'C12', 'S1', 'P0492', 1, 'Bearing noise after 2 weeks', 'TO_SEND', 'Replaced from stock', 1272.50, '2026-12-07T10:00:00'),
      ('wc1', 'WC/26-27/0001', 'C10', 'S1', 'P0487', 1, 'Main bearing scoring', 'WITH_SUPPLIER', 'Credit note awaited', 455, '2026-12-03T16:00:00')
    `).run();

    // Vouchers
    db.prepare(`
      INSERT INTO vouchers (id, voucher_no, voucher_type, voucher_date, party_name, account_name, to_account, amount, gst_amount, ref_no, note, reconciled, created_by)
      VALUES
      ('v1', 'RC/26-27/0418', 'RC', '2026-12-10', 'Sorath Auto Traders', 'Bank of Baroda CC A/c', '', 118375, 0, 'NEFT-99812', 'Against pending bills', 1, 'Account'),
      ('v2', 'RC/26-27/0417', 'RC', '2026-12-10', 'New Bharat Automobiles', 'Bank of Baroda Current A/c', '', 62221, 0, 'UPI-44120', 'Part payment', 0, 'Account'),
      ('v3', 'RC/26-27/0416', 'RC', '2026-12-10', 'Navkar Auto Parts', 'Cash', '', 6712, 0, '', 'Cash collection', 1, 'Account'),
      ('v4', 'PY/26-27/0067', 'PY', '2026-12-10', 'JHI supplier', 'Bank of Baroda CC A/c', '', 26711, 0, 'RTGS-7710', 'Bill settlement', 0, 'Account'),
      ('v5', 'EX/26-27/0112', 'EX', '2026-12-09', 'Godown Rent & Electricity', 'Bank of Baroda Current A/c', '', 73500, 0, 'CHQ-1022', 'Dec month rent & power', 1, 'Account')
    `).run();

    // Audit Logs
    db.prepare(`
      INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at)
      VALUES
      ('Admin', 'SYSTEM_SEED', 'Company', '1', 'Initialized M2K ENTERPRISES Force Motors ERP database', '2026-12-10T08:00:00'),
      ('Mahesh', 'ADJUSTMENT_CREATED', 'StockAdjustment', 'ADJ/26-27/0004', 'Reported 2 pcs short for A000020140352 (Waiting Admin approval)', '2026-12-10T09:20:00'),
      ('Vipul', 'ORDER_HELD', 'SalesOrder', 'SO/26-27/0006', 'Order held: Bills overdue and credit limit crossed', '2026-12-10T10:40:00'),
      ('Account', 'RECEIPT_POSTED', 'Voucher', 'RC/26-27/0418', 'Received ₹1,18,375 from Sorath Auto Traders', '2026-12-10T11:30:00')
    `).run();

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
