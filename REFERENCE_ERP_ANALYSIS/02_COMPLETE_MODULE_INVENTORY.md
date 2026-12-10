# 02 — Complete Module Inventory & Master Feature Matrix

## 1. Module Hierarchy (57 Top-Level Navigation Items)

The reference ERP organizes **1 Dashboard + 56 Modules** into **7 Functional Groups**:

1. **Dashboard (1):** `Dashboard` (`#/home`)
2. **Sales (10):** `Sales order` (`#/sell`), `Pending orders` (`#/orders`), `Make challan` (`#/mkch`), `Challans and picking` (`#/challans`), `Invoices` (`#/invoices`), `Counter bill` (`#/sell?k=inv`), `Dispatch and LR` (`#/dispatch`), `Sales returns` (`#/srets`), `Quotations and proforma` (`#/quotes`), `Not in stock yet` (`#/back`)
3. **Parts (6):** `Catalogue` (`#/parts`), `Find by vehicle` (`#/vehicles`), `Price lists` (`#/prices`), `Barcode labels` (`#/labels`), `Brands, categories, vehicles` (`#/masters`), `Excel import and export` (`#/import`)
4. **Stock (5):** `Stock` (`#/stock`), `Racks` (`#/wh`), `Physical count` (`#/counts`), `Adjustment and damage` (`#/adjust`), `Movement history` (`#/moves`)
5. **Purchase (11):** `Purchase desk` (`#/buy`), `Purchase entry` (`#/pinv/new`), `In transit` (`#/transit`), `Inward` (`#/grns`), `Claims to company` (`#/pcls`), `Reorder sheet` (`#/reorder`), `Purchase orders` (`#/pos`), `Purchase bills` (`#/pinvs`), `Supplier quotations` (`#/rfqs`), `Purchase returns` (`#/prets`), `Suppliers` (`#/sups`)
6. **Customers (4):** `Customers and dealers` (`#/custs`), `Outstanding` (`#/due`), `Payment reminders` (`#/remind`), `Warranty claims` (`#/claims`)
7. **Accounts (12):** `Accounts` (`#/accounts`), `Vouchers` (`#/vouchers`), `Cash and bank book` (`#/book/cash`), `Bank reconciliation` (`#/reco`), `Trial balance` (`#/tb`), `Profit and loss` (`#/pl`), `Balance sheet` (`#/bs`), `GST` (`#/gst`), `CA pack` (`#/capack`), `E-invoice and e-way bill` (`#/einv`), `Tally export` (`#/tally`), `Financial year` (`#/fy`)
8. **Office (8):** `Daily report` (`#/daily`), `Reports` (`#/reports` — 31 sub-reports), `Edited bills` (`#/edits`), `Approvals` (`#/approvals`), `Employees and roles` (`#/team`), `Activity and audit log` (`#/log`), `Backup and recovery` (`#/backup`), `Settings` (`#/settings`)

---

## 2. Master Feature Matrix

Every discovered feature across all 57 modules and sub-workflows:

| Feature ID | Module | Feature | Existing Behaviour | Role | Test Status | Proposed Improvement | Priority |
|---|---|---|---|---|---|---|---|
| F-001 | Auth | Access Code Gate | Client-side gate before PIN screen | All | Passed | Replace with proper tenant/workspace SSO & email/password + MFA | P0 |
| F-002 | Auth | Role/User Quick-Select & PIN | 6 user cards auto-login on click; 4-digit PIN auto-submits on 4th digit | All | Passed | Remove one-click bypass; enforce server-side JWT + password/PIN + rate limit | P0 |
| F-003 | Auth | Switch Login | Modal in top-right avatar switches user client-side | All | Passed | Invalidate server session/refresh token on logout | P0 |
| F-004 | Global | Global Search | Live dropdown matching Part No, Name, Rack, Stock, MRP, or Party | All | Passed | Add semantic/fuzzy OEM & vehicle search + keyboard shortcuts | P1 |
| F-005 | Global | Barcode Scanner Modal | Camera (Android Chrome) + USB/manual input routing to part detail | All | Passed | Add continuous multi-scan for picking, inward, and billing | P1 |
| F-006 | Dashboard | Financial KPIs & Period Toggle | Today / Month / Year sales, COGS, expenses, profit, purchases | Admin, Acct | Passed | Add custom date range, YoY comparison, and AI anomaly callouts | P1 |
| F-007 | Dashboard | Salesperson Personal Target | Monthly sales progress bar scoped to logged-in salesperson | Salesperson | Passed | Add commission tracking, pipeline forecast, and target alerts | P2 |
| F-008 | Dashboard | Orders Moving Pipeline | 6-stage clickable chevron pipeline (Approval → LR pending) | All (scoped) | Passed | Add SLA timers and real-time WebSocket updates | P1 |
| F-009 | Dashboard | Needs Attention Alerts | Role-scoped operational alerts (out of stock, overdue, approvals, etc.) | All (scoped) | Passed | Add severity filtering, snooze/assign, and AI reorder triggers | P1 |
| F-010 | Dashboard | Godown & 30-Day Sales Chart | Rack summary + clickable 30-day sales bar chart + best sellers | Role-scoped | Passed | Add interactive drill-down tooltips and margin overlay | P2 |
| F-011 | Sales | Sales Order Creation | Party selection, brand-wise discounts, margin preview, GST calc, save | Admin, Acct, Sales | Passed | Add stock reservation lock on save and credit-check warning preview | P0 |
| F-012 | Sales | Counter Bill (POS) | Defaults to Cash sale, optional mobile/name, payment mode, counter print | Admin, Acct, Sales | Passed | Add thermal 80mm receipt format and split-payment support | P1 |
| F-013 | Sales | Quotation & Proforma | Create quote/proforma, convert to SO (`Make order`), mark lost | Admin, Acct, Sales | Passed | Add quote expiry dates, version history, and win/loss analytics | P1 |
| F-014 | Sales | Excel Order Import | Upload Excel order & download template format | Admin, Acct, Sales | Blocked (UI inspected) | Validate SKUs/stock in preview modal before creating order | P1 |
| F-015 | Sales | Pending Orders & Approval | Filter tabs (Open, Ready, Waiting, Approval, Done); Approve/Reject | All (Approve: Admin) | Passed | Add multi-level approval rules and audit comments | P0 |
| F-016 | Sales | Make Challan | Lists parties with ready stock; select lines/qtys to create DC | All | Passed | Support partial auto-allocation by FIFO/priority | P1 |
| F-017 | Sales | Challans & Picking | Rack-ordered picking, picker dropdown, cartons, pack quick-fill, invoice conversion | All (Invoice: Admin/Acct) | Passed | Add mobile barcode picking verification to prevent wrong-part dispatch | P0 |
| F-018 | Sales | Invoices (Series M & L) | Dual series (`M` out-of-town, `L` local), GST breakdown, UPI QR, PDF/Print/WhatsApp | Admin, Acct, Sales | Passed | Add customizable templates and automated email/WhatsApp dispatch | P0 |
| F-019 | Sales | E-Invoice Lock Rule | Once IRN generated, `Edit bill` and `Cancel bill` are blocked for all users | Admin, Acct | Passed | Enforce lock at API/DB level + 24-hour IRN cancellation window support | P0 |
| F-020 | Sales | Dispatch & LR | Pipeline (Check/pack, LR pending, On the way, Delivered) + Add/Change LR | All | Passed | Add transporter API tracking & proof-of-delivery (POD) image upload | P2 |
| F-021 | Sales | Sales Returns & Credit Notes | Select bill, qty, reason, goods condition (good/damaged/not back) → CN | Admin, Acct, Sales, Purch | Passed | Enforce return qty ≤ billed qty − prior returns at server level | P0 |
| F-022 | Sales | Backorders (Not in stock yet) | Aggregates shortage across SOs vs stock/transit/PO; links to reorder | Admin, Acct, Sales, Purch | Passed | Auto-notify salesperson when backordered stock arrives on GRN | P1 |
| F-023 | Parts | Parts Catalogue & Search | Filter by vehicle, 19 categories, brand, stock status; 1,139+ parts | All | Passed | Add server-side pagination, fuzzy OEM search, and part photos | P0 |
| F-024 | Parts | Part CRUD & Soft Delete | Create/edit SKU, OEM/alt nos, HSN, GST, MRP, cost, min/max, rack; soft-deactivate | Admin, Purch | Passed | Add audit trail on price changes and bulk edit | P0 |
| F-025 | Parts | Part Detail & Ledger | Stock card, purchase cost history, sales history, party rates, qty discounts | All (cost hidden for Sales/WH) | Passed | Add demand forecast chart and interchangeable parts cross-link | P1 |
| F-026 | Parts | Find by Vehicle | Filter by Make, Model, Year, Variant | All | Passed | Add VIN/chassis lookup and multi-vehicle fitment matrix | P1 |
| F-027 | Parts | Price Lists & Bulk MRP | Brand tabs, customer-specific net rate preview, Excel/PDF/CSV, bulk MRP change | Admin, Acct, Sales | Passed | Add scheduled price-list effective dates and dealer portal sharing | P1 |
| F-028 | Parts | Barcode Labels | Add parts or print from GRN; live label preview with barcode/rack/MRP | Admin, WH, Purch | Passed | Support thermal label sizes (50x25mm, 38x25mm) and ZPL/PDF | P2 |
| F-029 | Parts | Masters (Brands/Cat/Vehicles) | Manage Brands (4), Categories (19), Vehicles (6) | Admin, Purch | Passed | Allow full CRUD on categories & vehicles with dependency checks | P1 |
| F-030 | Parts | Excel Import & Export | Download all parts / blank template; import updates existing & adds new | Admin, Purch | Passed (UI) | Add dry-run diff preview and validation error report | P1 |
| F-031 | Stock | Stock Overview & Tags | 12 status filters (Low, Out, Reserved, Transit, Claim, Over-max, Fast/Slow/Dead, Damaged, Warranty) | All | Passed | Add ABC/XYZ classification and AI stockout risk score | P1 |
| F-032 | Stock | Racks & Bin Locations | 26 racks (`Rack 1–25`, `WR`), part finder, Move full/partial qty, Add rack/godown | All (Add: Admin/WH) | Passed | Support multi-warehouse transfers and bin capacity alerts | P0 |
| F-033 | Stock | Physical Count | Start count by warehouse/rack, scan/enter counted qty, variance value, finish | Admin, WH | Passed | Require supervisor approval before posting count variances | P1 |
| F-034 | Stock | Adjustment & Damage | 5 modes (Mark damaged, Stock less/more, Damaged to good, Scrap); threshold approval | Admin, WH | Passed (minor val bug) | Validate qty > 0 before submit; require photo for damage/scrap | P0 |
| F-035 | Stock | Movement History | 14 movement types, date range filter, Excel/PDF/CSV export | Admin, Acct, WH, Purch | Passed (date UI friction) | Fix date picker UX and add server-side streaming export | P1 |
| F-036 | Purchase | Purchase Desk | Monthly buy, payable, open POs, in-transit summary, quick actions | Admin, Acct, Purch | Passed | Add supplier lead-time & fill-rate KPIs | P2 |
| F-037 | Purchase | Purchase Entry (In-Transit) | Supplier, bill no, date, LR, company disc %, Excel upload, taxable+GST, match total | Admin, Acct, Purch | Passed | Add AI Invoice OCR to auto-extract supplier PDF/image bills | P1 |
| F-038 | Purchase | Inward (GRN) & Landed Cost | Receive in-transit bill, record good vs short/broken (claim), allocate freight by value | Admin, Acct, WH, Purch | Passed | Support partial GRN across multiple deliveries & auto-clear backorders | P0 |
| F-039 | Purchase | Claims to Company | Track short/damaged inward claims (`Pending`/`Settled`), `Piece came`, PDF/Excel | Admin, Acct, WH, Purch | Passed | Link settled claims to supplier credit notes automatically | P1 |
| F-040 | Purchase | Reorder Sheet | Filter by supplier, below-min or best-selling, edit qty, export/mail/save PO | Admin, Acct, WH, Purch | Passed | Integrate AI demand-based reorder quantities & lead-time buffers | P1 |
| F-041 | Purchase | Purchase Orders | Open/Completed POs, PDF/WhatsApp, convert to company bill (`Enter company bill`) | Admin, Acct, Purch | Passed | Enforce PO approval threshold (`₹2,00,000` setting) on server | P0 |
| F-042 | Purchase | Purchase Bills & Returns | Track due/overdue bills, pay, create Debit Notes (`DN`) for returns | Admin, Acct, Purch | Passed | Auto-reconcile GSTR-2B purchase ITC | P1 |
| F-043 | Purchase | Supplier Quotations (RFQ) | Compare quotes side-by-side across suppliers, order lowest per part | Admin, Acct, Purch | Passed | Add email/portal RFQ submission from suppliers | P2 |
| F-044 | Purchase | Suppliers | Supplier directory, ledger, open bills, purchase history, parts & prices | Admin, Acct, Purch | Passed | Add supplier performance scorecard (on-time, claim rate) | P2 |
| F-045 | Customers | Customers & Dealers | 24+ parties, GSTIN validation, brand discounts, credit limit/days, shipping addresses, profit tab | Admin, Acct, Sales | Passed | Add B2B dealer self-service portal & KYC document storage | P1 |
| F-046 | Customers | Outstanding & Reminders | To receive / To pay ageing (Not due, 1-30, 31-60, 61-90, 90+); Send reminders | Admin, Acct, Sales | Passed | Add automated scheduled WhatsApp/Email dunning workflows | P1 |
| F-047 | Customers | Warranty Claims | 4-stage workflow (Claim → Customer settled → With supplier → Settled) | Admin, Sales, WH, Purch | Passed | Add serial/batch tracking and photo evidence attachments | P1 |
| F-048 | Accounts | Accounts Hub & Books | Cash/Bank balances, Day book, Cash/Bank books, All ledgers, GST summary | Admin, Acct | Passed | Add multi-branch cash/bank consolidation | P0 |
| F-049 | Accounts | Vouchers (8 Types) | Receipt, Payment, Expense, Contra, Journal, Debit/Credit note, Refund; bill allocation | Admin, Acct | Passed | Enforce double-entry balance & invoice allocation integrity in DB | P0 |
| F-050 | Accounts | Bank Reconciliation | Import statement, auto/manual match, mark cleared, add voucher from unmatched line | Admin, Acct | Passed | Add CSV/MT940/Account Aggregator bank feed parser | P1 |
| F-051 | Accounts | Financial Statements | Trial Balance, P&L, Balance Sheet with ledger drill-down & Excel/PDF/CSV | Admin, Acct | Passed (minor fmt) | Standardize 2-decimal currency formatting & comparative periods | P0 |
| F-052 | Accounts | GST, CA Pack, E-Invoice, Tally | GSTR-3B/B2B/B2C/HSN/9, 16-sheet CA Pack, E-invoice/E-way, Tally XML | Admin, Acct | Passed | Integrate live NIC/GSP E-invoice & E-way bill APIs | P0 |
| F-053 | Accounts | Financial Year & Lock | FY summary, lock books up to date (`Admin` only), year-end carry forward | Admin, Acct (view) | Passed | Enforce book-lock date across all backdated voucher/bill APIs | P0 |
| F-054 | Office | Daily Report & 31 Reports | End-of-day register + 31 live-computed analytical reports across 7 categories | Admin, Acct, Purch | Passed | Add scheduled email/WhatsApp daily digest & custom report builder | P1 |
| F-055 | Office | Edited Bills & Audit Log | Bill edit history (same-day Acct rule, Admin any-day, IRN locked) + activity log | Admin, Acct (Edits) | Passed | Store immutable append-only audit logs with IP, user-agent & JSON diff | P0 |
| F-056 | Office | Approvals, Team, Backup, Settings | 3-item approval queue, 6 employees/5 roles matrix, 1.5MB JSON backup, company/rule settings | Admin | Passed (sticky UI overlap) | Add granular RBAC matrix, automated encrypted DB backups, fix sticky bar | P0 |
