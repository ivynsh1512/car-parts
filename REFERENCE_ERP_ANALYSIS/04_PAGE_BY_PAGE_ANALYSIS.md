# 04 — Page-by-Page Analysis

This document details the layout, routes, controls, and observable behavior of every inspected screen across the reference ERP (`https://demo-auto-parts-wholesale.vercel.app`).

---

## 1. Shell & Navigation Architecture

- **Desktop (`≥ 1280px`):** Fixed left sidebar (`232px` width) with brand header (`M2K ENTERPRISES / Force Motors spare parts`), `Dashboard`, and up to 7 collapsible/grouped sections (`Sales`, `Parts`, `Stock`, `Purchase`, `Customers`, `Accounts`, `Office`).
- **Mobile / Narrow (`< 900px`):** Left sidebar hides; replaced by a fixed 5-tab bottom bar (`Home`, `Parts`, `Sell` or `Challan`, `Stock`, `More` → `#/more` "All modules").
- **Persistent Top Header (`header#hd`):**
  - Left: Page title + date subtitle (on `#/home`) or `< Back` button + module title (on sub-pages).
  - Right: Red approval badge (`3 approvals waiting` for Admin), User avatar button (`A`/`J`/`M`/`K`/`V`), and Global Search (`Part number, name or party` + `Scan barcode` button).

---

## 2. Dashboard (`#/home`)
- **Admin & Accountant:**
  - Period segmented control (`Today`, `This month`, `This year`) + horizontal stacked bar (`Cost of parts`, `Expenses`, `Profit`) + `Sales` (before GST) & `Purchases` KPIs.
  - Quick Action bar (`7` buttons for Admin, `6` for Accountant).
  - `Orders moving` 6-stage chevron pipeline (`Waiting approval` → `Make challan` → `To pick` → `Make invoice` → `Check and pack` → `LR pending`).
  - `Needs attention` clickable alert rows (`10` for Admin, `8` for Accountant).
  - `Godown` card (`Main godown`, `6,995 pcs, 508 parts`, `₹13.53 L at cost`, rack mini-diagram).
  - `To receive and to pay` summary (`₹14.66 L` / `₹12.08 L`).
  - `Sales, last 30 days` clickable 30-bar chart (`₹11.04 L`).
  - `Best selling parts (30 days)` horizontal cards (8 items) + `Recent transactions` (8 rows).
- **Salesperson / Warehouse / Purchase Manager:** Scoped variations hiding restricted financials (see `03_LOGIN_AND_ROLE_ANALYSIS.md`).

---

## 3. Sales Module Pages
- **`#/sell` & `#/sell?k=inv` (Sales Order / Counter Bill / Quotation / Proforma):**
  - 4 mode tabs; `Choose party` modal (or `Cash sale` default on Counter bill); `Part code or name` + `Qty` + `Add`, `Excel order`, `Scan`, `Excel format`; per-line `−`/`+` qty, list rate, discount %, margin %; brand-wise discount; `PF, courier (GST inside)`, `Transport`, `Ship to`, `Note`, and `Save`.
- **`#/orders` (Pending Orders) & `#/so/:id`:**
  - Tabs: `Open`, `Stock ready`, `Waiting stock`, `Approval`, `Done`, `All`. Detail shows `Ordered/Sent/Ready/Pending/Transit/Net rate`, `Make challan`, `Edit`, `Send`, `Print`, `PDF`, `Cancel order`, plus `Approve`/`Reject` when on hold.
- **`#/mkch` (Make Challan) & `#/mkch?c=:custId`:**
  - Lists parties with ready stock; party view shows `Take <part>` checkboxes, rack tags, `Pending` vs `Stock`, editable `Challan quantity`.
- **`#/challans` (Challans & Picking) & `#/dc/:id`:**
  - Tabs: `To pick`, `Picked, make invoice`, `Invoiced`, `Cancelled`. Detail displays rack-ordered picking form, `Pack of N` quick-fill, `Taken out by` dropdown (5 godown staff), `Cartons`, `Save correction`, `Make invoice`.
- **`#/invoices` (Invoices) & `#/inv/:id`:**
  - Search + Series (`Both`, `M`, `L`) + Status (`All`, `Unpaid`, `Overdue`). Detail shows full GST invoice, UPI QR, Party Ledger Balance, `E-invoice and e-way bill` (`Make e-invoice` or `DEMO-IRN-xxxx`), `Payment` (`Take payment`, `Remind`, profit), `Dispatch` (`Add LR` / `Change LR`, `Delivered`), `Sales return`, `Edit bill`, `Cancel bill`.
- **`#/dispatch` (Dispatch & LR):** Tabs: `Check and pack`, `LR pending`, `On the way`, `Delivered`.
- **`#/srets` (Sales Returns) & `#/sret/new`, `#/sret/:id`:** Reason breakdown + Credit Notes (`CN/26-27/...`).
- **`#/quotes` (Quotations & Proforma) & `#/qt/:id`:** `Quotations` / `Proforma` tabs; detail has `Send`, `Print`, `PDF`, `Make order`, `Mark lost`.
- **`#/back` (Not in Stock Yet):** Backorder shortage table linking SOs to stock/transit/POs and `Open reorder sheet`.

---

## 4. Parts & Stock Module Pages
- **`#/parts` (Catalogue) & `#/part/:id`, `#/pedit/:id`:**
  - Filters: Vehicle, 19 Categories, Brand, Stock status. Part detail has KPIs, `Move to another place` modal, and 4 tabs (`Stock card`, `Purchase price`, `Sales`, `Prices` with party rates & qty discounts), each with `Excel`/`PDF`/`CSV` export. Edit page includes `Stop using this part` soft-deactivation.
- **`#/vehicles` (Find by Vehicle):** Make filter + vehicle cards → `Year` (`1997–2026`) & `Variant` (`T1`, `T2`, `BS4`, `BS6`) filters.
- **`#/prices` (Price Lists):** Brand tabs, `Rates for` customer selector (live net rate & discount % calculation), `Change many MRPs`, `Excel`/`PDF`/`CSV`.
- **`#/labels` (Barcode Labels):** Part picker, label count stepper, live barcode label preview, `Print N labels`.
- **`#/masters` (Brands, Categories, Vehicles):** 3 tabs with counts (`4`, `19`, `6`) and `Add brand`.
- **`#/import` (Excel Import & Export):** `Download all parts`, `Download blank format`, `Choose Excel file`.
- **`#/stock` (Stock):** Summary KPIs + 12 filter tabs (`All`, `Low`, `Out`, `Reserved`, `In transit`, `On claim`, `Above max`, `Fast`, `Slow`, `Dead`, `Damaged`, `Warranty`).
- **`#/wh` (Racks) & `#/wh/:whId/:rackId`:** Part-to-rack finder, 26 racks (`1–25`, `WR`), `Add rack`, `Add warehouse`, row-level modal with `Move` & `Labels`.
- **`#/counts` (Physical Count) & `#/cnt/:id`:** Active/past counts, `Start a count`, line-by-line `Counted` input + `Scan` + variance value.
- **`#/adjust` (Adjustment & Damage):** 5 adjustment modes, warehouse selector, part picker, qty, reason, `Earlier entries` (`Waiting approval` / `Posted`).
- **`#/moves` (Movement History):** `From`/`To` dates, 14-option `Type` dropdown, ledger table, `Excel`/`PDF`/`CSV`.

---

## 5. Purchase & Customers Module Pages
- **`#/buy` (Purchase Desk):** Monthly buy, payable, open POs, in-transit summary, quick links.
- **`#/pinv/new` (Purchase Entry):** Supplier, bill no/date, transport, LR, company disc %, Excel upload, part lines, `Total on the company bill, to match`.
- **`#/transit` (In Transit) & `#/grn/new?b=:id`, `#/grns`, `#/grn/:id`:** Transit bills → Inward receiving (shortage/broken becomes company claim; freight/loading/other allocated by value to `Landed cost`).
- **`#/pcls` (Claims to Company):** Pending/Settled claims, `Piece came`, `PDF`/`Excel`.
- **`#/reorder` (Reorder Sheet):** Supplier tabs, `Below minimum` / `All parts, best selling first`, editable order qty, `Order Excel`, `Mail to company`, `Save as purchase order`.
- **`#/pos` (`#/po/:id`), `#/pinvs` (`#/pinv/:id`), `#/rfqs` (`#/rfq/:id`), `#/prets` (`#/pret/:id`), `#/sups` (`#/sup/:id`):** Complete PO, Purchase Bill, multi-supplier RFQ rate comparison, Debit Note, and Supplier ledger/bills/history/prices views.
- **`#/custs` (`#/cedit/new`, `#/cust/:id`):** 24 customers, type filters, New Customer with GSTIN & brand discounts, 6-tab Customer Detail (`Open bills`, `Ledger`, `History`, `Discount`, `Profile`, `Profit`).
- **`#/due` (Outstanding), `#/remind` (Payment Reminders), `#/claims` (`#/claim/:id`):** Ageing buckets (`Not due`, `1–30`, `31–60`, `61–90`, `90+`), daily reminder queue, 4-stage Warranty Claim workflow.

---

## 6. Accounts & Office Module Pages
- **`#/accounts`:** Cash & Bank balances (`BoB CC`, `BoB Current`), 5 voucher shortcuts, 7 Books, 8 Statements, GST summary.
- **`#/vouchers` (`#/voucher/:type`):** Day book + 8 voucher types (`Receipt`, `Payment`, `Expense`, `Contra`, `Journal`, `Debit note`, `Credit note`, `Refund`).
- **`#/book/cash`, `#/reco`, `#/tb`, `#/pl`, `#/bs`:** Cash/Bank books, Bank reconciliation (statement import, match, add voucher, mark cleared), Trial Balance, P&L, Balance Sheet (all with ledger drill-down & exports).
- **`#/gst`, `#/capack`, `#/einv`, `#/tally`, `#/fy`:** 8-tab GST (`GSTR-3B`, `B2B`, `B2C`, `Credit notes`, `HSN`, `Purchases`, `GSTR-9`, `Documents`), 16-sheet CA Pack, E-invoice/E-way bill, Tally XML export, Financial Year & Book Lock.
- **`#/daily`, `#/reports`, `#/edits`, `#/approvals`, `#/team`, `#/log`, `#/backup`, `#/settings`:** Daily register, 31 live-computed reports, Edited bills log, 3-item Approval queue, 6 Employees & 5-Role permission matrix, Activity log, `1,497 KB` JSON Backup/Recovery, and Business/Rules/Series/Staff/Transporter settings.
