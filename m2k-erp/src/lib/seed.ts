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
      JSON.stringify(['VRL Logistics', 'Shree Maruti Courier', 'Patel Roadways', 'Gati', 'SafeExpress', 'Own tempo']),
      JSON.stringify(['Ramesh', 'Suresh', 'Bharat', 'Dinesh', 'Mukesh'])
    );

    const roleDefs = [
      { id: 'r_admin', name: 'Admin', maxDisc: 100, perms: { view_financials: true, view_cost: true, create_sales: true, edit_invoices: true, approve_orders: true, manage_picking: true, manage_parts: true, manage_stock: true, approve_adjustments: true, manage_purchase: true, manage_customers: true, manage_accounts: true, manage_gst: true, lock_books: true, manage_admin: true } },
      { id: 'r_acct', name: 'Accountant', maxDisc: 10, perms: { view_financials: true, view_cost: true, create_sales: true, edit_invoices: true, approve_orders: false, manage_picking: true, manage_parts: false, manage_stock: false, approve_adjustments: false, manage_purchase: true, manage_customers: true, manage_accounts: true, manage_gst: true, lock_books: false, manage_admin: false } },
      { id: 'r_sales', name: 'Salesperson', maxDisc: 5, perms: { view_financials: false, view_cost: false, create_sales: true, edit_invoices: false, approve_orders: false, manage_picking: false, manage_parts: false, manage_stock: false, approve_adjustments: false, manage_purchase: false, manage_customers: true, manage_accounts: false, manage_gst: false, lock_books: false, manage_admin: false } },
      { id: 'r_wh', name: 'Warehouse staff', maxDisc: 0, perms: { view_financials: false, view_cost: false, create_sales: false, edit_invoices: false, approve_orders: false, manage_picking: true, manage_parts: true, manage_stock: true, approve_adjustments: false, manage_purchase: false, manage_customers: false, manage_accounts: false, manage_gst: false, lock_books: false, manage_admin: false } },
      { id: 'r_purch', name: 'Purchase manager', maxDisc: 5, perms: { view_financials: false, view_cost: true, create_sales: false, edit_invoices: false, approve_orders: false, manage_picking: true, manage_parts: true, manage_stock: false, approve_adjustments: false, manage_purchase: true, manage_customers: false, manage_accounts: false, manage_gst: false, lock_books: false, manage_admin: false } },
    ];
    const insertRole = db.prepare('INSERT INTO roles (id, name, max_discount_pct, permissions_json) VALUES (?, ?, ?, ?)');
    for (const r of roleDefs) insertRole.run(r.id, r.name, r.maxDisc, JSON.stringify(r.perms));

    const users = [
      { id: 'u1', name: 'Admin', username: 'admin', roleId: 'r_admin', pin: '1111', target: 0, color: '#0284c7' },
      { id: 'u2', name: 'Rohan', username: 'rohan', roleId: 'r_acct', pin: '2222', target: 0, color: '#2563eb' },
      { id: 'u3', name: 'Aarav', username: 'aarav', roleId: 'r_sales', pin: '3333', target: 600000, color: '#059669' },
      { id: 'u4', name: 'Vikram', username: 'vikram', roleId: 'r_wh', pin: '4444', target: 0, color: '#d97706' },
      { id: 'u5', name: 'Nikhil', username: 'nikhil', roleId: 'r_purch', pin: '5555', target: 0, color: '#7c3aed' },
      { id: 'u6', name: 'Karan', username: 'karan', roleId: 'r_sales', pin: '6666', target: 500000, color: '#0d9488' },
    ];
    const insertUser = db.prepare('INSERT INTO users (id, name, username, role_id, pin_hash, monthly_target, can_login, avatar_color) VALUES (?, ?, ?, ?, ?, ?, 1, ?)');
    for (const u of users) insertUser.run(u.id, u.name, u.username, u.roleId, hashPin(u.pin), u.target, u.color);

    const brands = [
      ['B_FORCE', 'FORCE', 'Force Motors Genuine', 'Force Motors Ltd'],
      ['B_JHI', 'JHI', 'JHI Precision', 'JHI Auto Components'],
      ['B_SC', 'SC', 'SC Spares', 'SC Automotive'],
      ['B_GULF', 'GULF', 'Gulf Oil', 'Gulf Oil Lubricants India'],
    ];
    for (const b of brands) db.prepare('INSERT INTO brands (id, code, name, manufacturer) VALUES (?, ?, ?, ?)').run(...b);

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
    for (const c of categories) db.prepare('INSERT INTO categories (id, parent_group, name, default_hsn) VALUES (?, ?, ?, ?)').run(...c);

    const vehicles = [
      ['V_TT', 'Force Motors', 'Traveller', 'Commercial Van / Ambulance', JSON.stringify(['T1', 'T2', 'BS4', 'BS6'])],
      ['V_URB', 'Force Motors', 'Urbania', 'Premium Van', JSON.stringify(['BS6', '10S', '13S', '17S'])],
      ['V_TRX', 'Force Motors', 'Trax', 'MUV / Cruiser', JSON.stringify(['Cruiser', 'Toofan', 'BS4', 'BS6'])],
      ['V_GUR', 'Force Motors', 'Gurkha', '4x4 Off-Road', JSON.stringify(['3-Door', '5-Door', 'BS6'])],
      ['V_BAL', 'Force Motors', 'Balwan tractor', 'Tractor', JSON.stringify(['400', '450', '500'])],
      ['V_MAT', 'Force Motors', 'Matador', 'Legacy LCV', JSON.stringify(['F305', 'F307'])],
    ];
    for (const v of vehicles) db.prepare('INSERT INTO vehicles (id, make, model, vehicle_type, variants_json) VALUES (?, ?, ?, ?, ?)').run(...v);

    const racks = [
      ['R1', '1', 'Engine & Cooling'], ['R2', '2', 'Brakes & Rotors'], ['R3', '3', 'Clutch & Gearbox'],
      ['R4', '4', 'Suspension & Springs'], ['R5', '5', 'Electrical & Alternators'], ['R6', '6', 'Filters & Fuel'],
      ['R7', '7', 'Steering & Hydraulics'], ['R8', '8', 'Oils & Lubricants'], ['RWR', 'WR', 'Heavy Body & Bumpers'],
    ];
    for (const r of racks) db.prepare('INSERT INTO racks (id, code, label, rows_count) VALUES (?, ?, ?, 6)').run(...r);

    const suppliers = [
      ['S1', 'Force Motors Ltd, Pithampur', 'FORCE', 'Pithampur', 'Madhya Pradesh', '23', '23ABCDE1037F1Z1', '9826011223', 30, 845200, 95400],
      ['S2', 'JHI Precision Works, Rajkot', 'JHI', 'Rajkot', 'Gujarat', '24', '24ABCDE4411K1Z5', '9825199001', 30, 124000, 0],
      ['S3', 'SC Automotive Spares', 'SC', 'Ahmedabad', 'Gujarat', '24', '24ABCDE5522M1Z2', '9825088776', 21, 0, 0],
      ['S4', 'Gulf Lubricants Depot', 'GULF', 'Vadodara', 'Gujarat', '24', '24ABCDE9988P1Z9', '9824077665', 15, 0, 0],
    ];
    for (const s of suppliers) db.prepare('INSERT INTO suppliers (id, name, brand_code, city, state, state_code, gstin, phone, credit_days, balance, overdue) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(...s);

    const parts = [
      ['P101', 'B_FORCE', 'CAT_ENG', 'S1', 'FM-ENG-1042', 'M2K-ENG-1042', '26101042', '8904001010421', 'FORCE TRAVELLER OIL COOLER ASSY', '84099990', 18, 3450, 2750, 30, 1925.00, 1925.00, 'pc', 1, 8, 35, '1', 1, 24, 2, 0, 0, 0, ['V_TT', 'V_URB']],
      ['P102', 'B_FORCE', 'CAT_BRK', 'S1', 'FM-BRK-2088', 'M2K-BRK-2088', '26202088', '8904001020888', 'FORCE FRONT VENTILATED DISC ROTOR', '87083000', 18, 2180, 1740, 30, 1218.00, 1218.00, 'pc', 2, 10, 40, '2', 1, 32, 4, 0, 0, 0, ['V_TT', 'V_TRX']],
      ['P103', 'B_FORCE', 'CAT_GB', 'S1', 'FM-CLT-3015', 'M2K-CLT-3015', '26303015', '8904001030153', 'FORCE HEAVY DUTY CLUTCH PLATE 260MM', '87089300', 18, 3890, 3100, 28, 2232.00, 2232.00, 'pc', 1, 6, 25, '3', 2, 14, 2, 0, 1, 0, ['V_TT', 'V_URB', 'V_GUR']],
      ['P104', 'B_FORCE', 'CAT_SUSP', 'S1', 'FM-SUS-4021', 'M2K-SUS-4021', '26404021', '8904001040213', 'FORCE TRAX LEAF SPRING SHACKLE KIT', '87088000', 18, 760, 600, 30, 420.00, 420.00, 'kit', 5, 15, 60, '4', 1, 48, 0, 0, 0, 0, ['V_TRX', 'V_GUR']],
      ['P105', 'B_FORCE', 'CAT_ELEC', 'S1', 'FM-ELE-5090', 'M2K-ELE-5090', '26505090', '8904001050908', 'FORCE URBANIA 12V 110A ALTERNATOR', '85115000', 18, 7850, 6200, 28, 4464.00, 4464.00, 'pc', 1, 4, 15, '5', 2, 7, 1, 0, 0, 0, ['V_URB', 'V_TT']],
      ['P106', 'B_FORCE', 'CAT_COOL', 'S1', 'FM-COOL-6011', 'M2K-COL-6011', '26606011', '8904001060114', 'FORCE INTERCOOLER SILICONE HOSE KIT', '40093100', 18, 1290, 1020, 30, 714.00, 714.00, 'kit', 4, 12, 50, '1', 3, 5, 0, 20, 0, 0, ['V_TT', 'V_URB', 'V_TRX']],
      ['P107', 'B_FORCE', 'CAT_BODY', 'S1', 'FM-BODY-7034', 'M2K-BDY-7034', '26707034', '8904001070342', 'FORCE TRAVELLER REAR BUMPER STEP', '87082900', 18, 2940, 2350, 30, 1645.00, 1645.00, 'pc', 1, 5, 20, 'WR', 1, 11, 0, 0, 0, 0, ['V_TT']],
      ['P108', 'B_FORCE', 'CAT_GB', 'S1', 'FM-GB-8019', 'M2K-GBX-8019', '26808019', '8904001080198', 'FORCE G28 GEARBOX SYNCHRO RING', '87084000', 18, 1150, 910, 30, 637.00, 637.00, 'pc', 5, 12, 45, '3', 1, 0, 0, 30, 2, 0, ['V_TT', 'V_TRX']],
      ['P109', 'B_FORCE', 'CAT_COOL', 'S1', 'FM-FIL-9004', 'M2K-FIL-9004', '26909004', '8904001090043', 'FORCE CRDI PRIMARY FUEL FILTER', '84212300', 18, 540, 430, 30, 301.00, 301.00, 'pc', 10, 25, 120, '6', 1, 86, 6, 0, 0, 0, ['V_TT', 'V_URB', 'V_TRX', 'V_GUR']],
      ['P110', 'B_FORCE', 'CAT_SUSP', 'S1', 'FM-STR-1120', 'M2K-STR-1120', '26111120', '8904001111203', 'FORCE POWER STEERING PUMP ASSY', '84136090', 18, 5400, 4300, 28, 3096.00, 3096.00, 'pc', 1, 4, 18, '7', 1, 9, 0, 0, 0, 0, ['V_TT', 'V_URB']],
      ['P111', 'B_JHI', 'CAT_SUSP', 'S2', 'JH-BJ-2210', 'M2K-JHI-2210', '44102210', '8904002022102', 'JHI UPPER & LOWER BALL JOINT SET', '87089900', 18, 1480, 1140, 25, 855.00, 855.00, 'set', 2, 10, 40, '4', 2, 26, 0, 0, 0, 0, ['V_TRX', 'V_GUR']],
      ['P112', 'B_SC', 'CAT_COOL', 'S3', 'SC-WP-3340', 'M2K-SCP-3340', '61603340', '8904003033404', 'SC HEAVY DUTY WATER PUMP OM616', '84133090', 18, 1650, 1250, 25, 937.50, 937.50, 'pc', 2, 12, 45, '1', 4, 4, 0, 15, 0, 0, ['V_TT', 'V_TRX', 'V_BAL', 'V_MAT']],
      ['P113', 'B_GULF', 'CAT_OIL', 'S4', 'GF-15W40-5L', 'M2K-GLF-1540', 'GLF15W40', '8904004015407', 'GULF CARGO POWER 15W-40 5L', '27101990', 18, 1920, 1520, 22, 1185.60, 1185.60, 'can', 4, 15, 70, '8', 1, 42, 0, 0, 0, 0, ['V_TT', 'V_URB', 'V_TRX', 'V_BAL']],
      ['P114', 'B_FORCE', 'CAT_ENG', 'S1', 'FM-GSK-4405', 'M2K-GSK-4405', '26444405', '8904001044051', 'FORCE FULL ENGINE OVERHAUL GASKET KIT', '84841090', 18, 1890, 1510, 30, 1057.00, 1057.00, 'kit', 2, 8, 30, '1', 2, 3, 0, 0, 0, 0, ['V_TT', 'V_TRX', 'V_MAT']],
    ];
    const insertPart = db.prepare(`
      INSERT INTO parts (
        id, brand_id, category_id, supplier_id, part_no, sku, oem_nos, barcode, name, hsn, gst_pct,
        mrp, purchase_rate, company_disc_pct, avg_cost, last_cost, unit, master_pack, min_stock, max_stock,
        rack_code, rack_row, stock_good, stock_reserved, stock_transit, stock_damaged, stock_claim, is_active, vehicles_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);
    for (const p of parts) insertPart.run(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8], p[9], p[10], p[11], p[12], p[13], p[14], p[15], p[16], p[17], p[18], p[19], p[20], p[21], p[22], p[23], p[24], p[25], p[26], JSON.stringify(p[27]));

    const customers = [
      ['C01', 'M2K-C01', 'Counter Cash Sale', 'Retailer', 'Ahmedabad', 'Gujarat', '24', 'Relief Road Counter', '', '9999900000', '', 0, 0, 'u3', 'Own tempo', 0, '{"general":0,"FORCE":0,"JHI":0,"SC":0,"GULF":0}', 0, 0],
      ['C02', 'M2K-C02', 'Gujarat Fleet Spares', 'Fleet', 'Ahmedabad', 'Gujarat', '24', 'Naroda GIDC Phase II', '24ABCDE1101F1Z2', '9825010101', '9825010102', 200000, 30, 'u6', 'Own tempo', 1, '{"general":10,"FORCE":10,"JHI":12,"SC":12,"GULF":8}', 42500, 14200],
      ['C03', 'M2K-C03', 'Surat Commercial Motors', 'Distributor', 'Surat', 'Gujarat', '24', 'Udhna Industrial Estate', '24ABCDE2036F1Z8', '9825020204', '9825020205', 500000, 30, 'u3', 'Patel Roadways', 1, '{"general":17,"FORCE":18,"JHI":17,"SC":17,"GULF":15}', 186400, 0],
      ['C04', 'M2K-C04', 'Baroda Transport Co.', 'Dealer', 'Vadodara', 'Gujarat', '24', 'Makarpura GIDC', '24ABCDE3099G1Z4', '9825030301', '', 300000, 30, 'u3', 'VRL Logistics', 1, '{"general":15,"FORCE":15,"JHI":15,"SC":15,"GULF":12}', 112800, 28500],
      ['C05', 'M2K-C05', 'Saurashtra Force Agencies', 'Dealer', 'Rajkot', 'Gujarat', '24', 'Gondal Road Auto Market', '24ABCDE4088H1Z1', '9825040401', '', 400000, 30, 'u6', 'Shree Maruti Courier', 1, '{"general":16,"FORCE":16,"JHI":16,"SC":16,"GULF":14}', 154900, 0],
      ['C06', 'M2K-C06', 'Kutch Diesel & Parts', 'Workshop', 'Bhuj', 'Gujarat', '24', 'Mirzapar Highway', '24ABCDE5077J1Z6', '9825050501', '', 120000, 21, 'u3', 'Patel Roadways', 1, '{"general":14,"FORCE":14,"JHI":15,"SC":15,"GULF":10}', 38600, 9400],
      ['C07', 'M2K-C07', 'Mehsana Auto Hub', 'Workshop', 'Mehsana', 'Gujarat', '24', 'Modhera Road', '24ABCDE6066K1Z3', '9825060601', '', 75000, 15, 'u6', 'Own tempo', 1, '{"general":12,"FORCE":12,"JHI":12,"SC":12,"GULF":10}', 81200, 22400],
      ['C08', 'M2K-C08', 'Bhavnagar Truck Care', 'Retailer', 'Bhavnagar', 'Gujarat', '24', 'Chitra GIDC', '24ABCDE7055L1Z9', '9825070701', '', 150000, 21, 'u6', 'VRL Logistics', 1, '{"general":15,"FORCE":15,"JHI":15,"SC":15,"GULF":12}', 31500, 0],
    ];
    for (const c of customers) db.prepare('INSERT INTO customers (id, party_code, name, customer_type, city, state, state_code, address, gstin, owner_whatsapp, accountant_whatsapp, credit_limit, credit_days, salesperson_id, transport, reminders_on, discounts_json, balance, overdue) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(...c);

    db.prepare(`INSERT INTO sales_orders (id, doc_no, doc_type, customer_id, salesperson_id, status, hold_reason, transport, pf_charge, note, taxable_total, gst_total, grand_total, created_at) VALUES
      ('so5', 'SO/26-27/0105', 'SO', 'C08', 'u6', 'WAITING_APPROVAL', 'Extra discount 9% exceeds 5% limit', 'VRL Logistics', 0, 'Urgent', 2925.42, 526.58, 3452, '2026-12-10T10:05:00'),
      ('so6', 'SO/26-27/0106', 'SO', 'C07', 'u6', 'WAITING_APPROVAL', 'Overdue bills and credit limit crossed', 'Own tempo', 0, '', 5853.39, 1053.61, 6907, '2026-12-10T10:40:00'),
      ('so4', 'SO/26-27/0104', 'SO', 'C05', 'u6', 'OPEN', '', 'Shree Maruti Courier', 0, 'Standard dispatch', 12279.66, 2210.34, 14490, '2026-12-10T09:15:00'),
      ('qt2', 'QT/26-27/0102', 'QUOTE', 'C02', 'u3', 'OPEN', '', 'Own tempo', 0, 'Fleet maintenance quote', 5262.71, 947.29, 6210, '2026-12-09T15:30:00')`).run();

    db.prepare(`INSERT INTO sales_order_items (id, order_id, part_id, qty, challaned_qty, mrp, disc_pct, gst_pct, net_rate, line_total) VALUES
      ('soi1', 'so5', 'P102', 2, 0, 2180, 9, 18, 1983.80, 3967.60),
      ('soi2', 'so6', 'P105', 1, 0, 7850, 12, 18, 6908.00, 6908.00),
      ('soi3', 'so4', 'P101', 5, 0, 3450, 16, 18, 2898.00, 14490.00),
      ('soi4', 'qt2', 'P101', 2, 0, 3450, 10, 18, 3105.00, 6210.00)`).run();

    db.prepare(`INSERT INTO challans (id, challan_no, order_id, customer_id, status, picker_name, cartons, created_at) VALUES
      ('dc1', 'M/26-27/02401', 'so4', 'C04', 'TO_PICK', '', 1, '2026-12-10T11:00:00'),
      ('dc2', 'M/26-27/02402', 'so4', 'C03', 'PICKED', 'Ramesh', 2, '2026-12-10T09:30:00')`).run();

    db.prepare(`INSERT INTO challan_items (id, challan_id, part_id, qty, picked_qty, mrp, disc_pct, gst_pct) VALUES
      ('dci1', 'dc1', 'P104', 4, 0, 760, 15, 18), ('dci2', 'dc1', 'P109', 10, 0, 540, 15, 18), ('dci3', 'dc2', 'P102', 4, 4, 2180, 17, 18)`).run();

    db.prepare(`INSERT INTO invoices (id, invoice_no, series, challan_id, customer_id, salesperson_id, invoice_date, due_date, taxable_total, cgst_total, sgst_total, igst_total, pf_charge, round_off, grand_total, paid_amount, cost_total, irn_no, ack_no, irn_locked, dispatch_status, transport, lr_no, cartons, edit_count) VALUES
      ('inv1', 'M/26-27/02395', 'M', NULL, 'C04', 'u3', '2026-12-10', '2026-12-31', 9940.68, 894.66, 894.66, 0, 0, 0, 11730, 0, 7700, '', '', 0, 'LR_PENDING', 'VRL Logistics', '', 1, 0),
      ('inv2', 'M/26-27/02396', 'M', NULL, 'C03', 'u3', '2026-12-10', '2026-01-09', 14237.29, 1281.36, 1281.35, 0, 0, 0, 16800, 0, 11160, '', '', 0, 'LR_PENDING', 'Patel Roadways', '', 2, 0),
      ('inv3', 'M/26-27/02397', 'M', NULL, 'C05', 'u6', '2026-12-10', '2026-01-09', 11525.42, 1037.29, 1037.29, 0, 0, 0, 13600, 0, 8928, '', '', 0, 'ON_THE_WAY', 'Shree Maruti Courier', 'LR884210', 1, 0),
      ('inv4', 'L/26-27/00312', 'L', NULL, 'C01', 'u6', '2026-12-10', '2026-12-10', 6508.47, 585.76, 585.77, 0, 0, 0, 7680, 7680, 4742, '', '', 0, 'DELIVERED', 'Counter', '', 1, 0),
      ('inv5', 'M/26-27/02390', 'M', NULL, 'C03', 'u6', '2026-12-09', '2026-01-08', 18474.58, 1662.71, 1662.71, 0, 0, 0, 21800, 0, 14250, 'IRN-M2K-901244', '14502289', 1, 'ON_THE_WAY', 'Patel Roadways', 'LR884005', 3, 1)`).run();

    db.prepare(`INSERT INTO invoice_items (id, invoice_id, part_id, qty, mrp, disc_pct, gst_pct, taxable_amount, gst_amount, line_total, cost_amount) VALUES
      ('ii1', 'inv1', 'P101', 4, 3450, 15, 18, 9940.68, 1789.32, 11730, 7700),
      ('ii2', 'inv2', 'P103', 5, 3890, 14, 18, 14237.29, 2562.71, 16800, 11160),
      ('ii3', 'inv3', 'P105', 2, 7850, 13, 18, 11525.42, 2074.58, 13600, 8928),
      ('ii4', 'inv4', 'P113', 4, 1920, 0, 18, 6508.47, 1171.53, 7680, 4742),
      ('ii5', 'inv5', 'P102', 12, 2180, 17, 18, 18474.58, 3325.42, 21800, 14250)`).run();

    db.prepare(`INSERT INTO purchase_bills (id, our_no, supplier_bill_no, supplier_id, bill_date, due_date, transport, lr_no, disc_pct, taxable_total, gst_total, grand_total, paid_amount, status, freight_cost, created_at) VALUES
      ('pb1', 'PB/26-27/0102', 'FM-INV-88412', 'S1', '2026-12-07', '2027-01-06', 'Patel Roadways', 'LR55210', 30, 33390, 6010.20, 39400, 0, 'IN_TRANSIT', 0, '2026-12-07T14:00:00'),
      ('pb2', 'PB/26-27/0101', 'FM-INV-88109', 'S1', '2026-12-05', '2027-01-04', 'VRL Logistics', 'LR70290', 30, 77000, 13860, 90860, 45000, 'INWARD_DONE', 1200, '2026-12-05T12:00:00')`).run();

    db.prepare(`INSERT INTO purchase_bill_items (id, bill_id, part_id, qty, received_good, claim_qty, rate, disc_pct, gst_pct, net_rate, landed_cost) VALUES
      ('pbi1', 'pb1', 'P108', 30, 0, 0, 910, 30, 18, 637.00, 637.00),
      ('pbi2', 'pb1', 'P106', 20, 0, 0, 1020, 30, 18, 714.00, 714.00),
      ('pbi3', 'pb2', 'P101', 40, 40, 0, 2750, 30, 18, 1925.00, 1955.00)`).run();

    db.prepare(`INSERT INTO supplier_claims (id, claim_no, bill_id, supplier_id, part_id, qty, reason, value_amount, status, created_at) VALUES
      ('clm1', 'CLM/26-27/0012', 'pb2', 'S1', 'P108', 2, 'Short received on GRN', 1274, 'PENDING', '2026-12-07T16:00:00'),
      ('clm2', 'CLM/26-27/0011', 'pb2', 'S1', 'P103', 1, 'Damaged clutch hub in transit', 2232, 'PENDING', '2026-12-06T11:30:00')`).run();

    db.prepare(`INSERT INTO stock_adjustments (id, adj_no, part_id, adj_type, qty, reason, value_amount, status, created_by, created_at) VALUES
      ('adj4', 'ADJ/26-27/0014', 'P103', 'STOCK_LESS', 2, 'Not found in Rack 3 during audit', 4464, 'WAITING_APPROVAL', 'Vikram', '2026-12-10T09:20:00'),
      ('adj3', 'ADJ/26-27/0013', 'P104', 'MARK_DAMAGED', 1, 'Moisture rust on shackle bolt', 420, 'POSTED', 'Vikram', '2026-12-08T14:10:00')`).run();

    db.prepare(`INSERT INTO stock_movements (id, part_id, move_type, doc_no, rack_loc, qty_in, qty_out, balance_after, created_by, created_at) VALUES
      ('mv1', 'P101', 'Sale', 'M/26-27/02395', '1-1', 0, 4, 24, 'Aarav', '2026-12-10T11:15:00'),
      ('mv2', 'P113', 'Sale', 'L/26-27/00312', '8-1', 0, 4, 42, 'Karan', '2026-12-10T10:30:00'),
      ('mv3', 'P101', 'Inward', 'GRN/26-27/0101', '1-1', 40, 0, 28, 'Vikram', '2026-12-05T15:00:00')`).run();

    db.prepare(`INSERT INTO warranty_claims (id, claim_no, customer_id, supplier_id, part_id, qty, issue, stage, resolution, amount, created_at) VALUES
      ('wc5', 'WC/26-27/0015', 'C03', 'S1', 'P105', 1, 'Alternator bearing noise under warranty', 'NEW', '', 4464, '2026-12-09T12:00:00'),
      ('wc3', 'WC/26-27/0013', 'C04', 'S1', 'P110', 1, 'Steering pump seal leak', 'TO_SEND', 'Replaced from stock', 3096, '2026-12-07T10:00:00'),
      ('wc1', 'WC/26-27/0011', 'C05', 'S1', 'P103', 1, 'Clutch plate spring rattle', 'WITH_SUPPLIER', 'Credit note awaited', 2232, '2026-12-03T16:00:00')`).run();

    db.prepare(`INSERT INTO vouchers (id, voucher_no, voucher_type, voucher_date, party_name, account_name, to_account, amount, gst_amount, ref_no, note, reconciled, created_by) VALUES
      ('v1', 'RC/26-27/0518', 'RC', '2026-12-10', 'Surat Commercial Motors', 'Bank of Baroda CC A/c', '', 95400, 0, 'NEFT-99812', 'Against pending bills', 1, 'Rohan'),
      ('v2', 'RC/26-27/0517', 'RC', '2026-12-10', 'Saurashtra Force Agencies', 'Bank of Baroda Current A/c', '', 54200, 0, 'UPI-44120', 'Part payment', 0, 'Rohan'),
      ('v3', 'RC/26-27/0516', 'RC', '2026-12-10', 'Counter Cash Sale', 'Cash', '', 7680, 0, '', 'Counter collection', 1, 'Rohan'),
      ('v4', 'PY/26-27/0087', 'PY', '2026-12-10', 'JHI Precision Works', 'Bank of Baroda CC A/c', '', 32500, 0, 'RTGS-7710', 'Bill settlement', 0, 'Rohan'),
      ('v5', 'EX/26-27/0122', 'EX', '2026-12-09', 'Godown Rent & Electricity', 'Bank of Baroda Current A/c', '', 48500, 0, 'CHQ-1022', 'Dec month rent & power', 1, 'Rohan')`).run();

    db.prepare(`INSERT INTO audit_logs (actor_name, action, entity_type, entity_id, details, created_at) VALUES
      ('Admin', 'SYSTEM_SEED', 'Company', '1', 'Initialized M2K ENTERPRISES Force Motors ERP database', '2026-12-10T08:00:00')`).run();

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
