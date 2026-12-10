# 05 — Functionality and Button Testing

This document records the functional testing of interactive controls, buttons, forms, validations, modals, filters, and exports observed during live testing across all 5 roles.

---

## 1. Authentication & Header Controls

| Control / Button | Location | Roles | Action & Result | Validation / Notes |
|---|---|---|---|---|
| `Open` (Access Gate) | `#` initial screen | All | Submits access code; transitions client-side to PIN screen | Zero XHR calls |
| User Card (`Admin`, `Account`, `Jignesh`, `Mahesh`, `Ketan`, `Vipul`) | PIN login screen | All | **One-click auto-login** into `#/home` without PIN | Bypasses PIN check (demo convenience, security flaw in prod) |
| `Enter PIN` + `Open` | PIN login screen | All | Auto-submits on 4th valid digit; invalid PIN shows `"Wrong PIN"` toast | Tested with invalid PIN `9999` → blocked |
| `Your login` (`A`/`J`/`M`/`K`/`V`) | Top header | All | Opens user dialog (`Name`, `Role`, `Switch login`, `Settings` for Admin) | `Switch login` returns to PIN screen |
| `3` (Approvals Badge) | Top header | Admin | Navigates to `#/approvals` (`Waiting 3`) | Hidden for non-Admin roles |
| Search (`Part number, name or party`) | Top header | All | Live dropdown for parts (rack, stock, MRP) & parties; `Enter` opens `#/parts?q=...` | Tested `A0000` & `Sorath` |
| `Scan barcode` | Top header | All | Opens camera/USB scanner modal; entering `A000026050470` + `Find` opens `#/part/P0483` | Works for USB/manual entry |

---

## 2. Sales, Challans, Invoices & Returns

| Control / Button | Location | Roles | Action & Result | Validation / Notes |
|---|---|---|---|---|
| Mode Tabs (`Sales order`, `Counter bill`, `Quotation`, `Proforma invoice`) | `#/sell` | Admin, Acct, Sales | Switches document mode & footer fields (`Payment` for Counter bill; `Transport`/`Ship to` for SO/Quote) | Preserves selected items |
| `Choose party` | `#/sell` | Admin, Acct, Sales | Opens searchable 24-party modal; auto-applies party's brand discount & default transport | Tested `Sardar Travels` (10% FORCE) |
| `Add` (Part line) | `#/sell` | Admin, Acct, Sales | Adds part line with stock, margin %, `−`/`+` qty, rate, disc % | Empty/0/`-1` qty → toast `"Enter quantity"` |
| `Save quotation` | `#/sell` | Admin, Acct, Sales | Saves `QT/26-27/0003` (`₹1,280.00`), increments `#/quotes` count to `3` | No party → toast `"Choose the party first"` + opens modal |
| `Make challan` | `#/so/:id`, `#/mkch` | All except — | Opens party challan builder with ready lines & editable challan qty | Checks `Stock` vs `Pending` |
| `Save correction` / `Make invoice` | `#/dc/:id` | Admin, Acct, WH, Purch | Updates picked qty, `Taken out by`, `Cartons`; converts picked DC to Invoice | `Pack of N` quick-fill button works |
| `Add LR` / `Delivered` | `#/dispatch`, `#/inv/:id` | Admin, Acct, WH, Purch | Updates dispatch stage (`LR pending` → `On the way` → `Delivered`) | Tested stage transitions |
| `Make e-invoice` / `Edit bill` / `Cancel bill` | `#/inv/:id` | Admin, Acct | Generates `DEMO-IRN-xxxx` or opens bill editor | Once IRN exists, `Edit bill` & `Cancel bill` are removed for all roles |
| `Save credit note` | `#/sret/new` | Admin, Acct, Sales, Purch | Creates `CN/26-27/...` with reason & goods disposition | 0 return qty → toast `"Enter the quantity"` |

---

## 3. Parts, Stock & Warehouse Controls

| Control / Button | Location | Roles | Action & Result | Validation / Notes |
|---|---|---|---|---|
| `Save part` | `#/pedit/new` | Admin, Purch | Validates and creates/updates SKU | Empty → `"Part number and name are needed"`; Duplicate SKU+Brand → `"This part number already exists for FORCE"` |
| `Stop using this part` | `#/pedit/:id` | Admin, Purch | Opens confirmation `"Stop using this part?"` (`Not now` / `Yes`) | Soft-deactivates (keeps historical bills); dismissed via `Not now` |
| `Move` | `#/part/:id`, `#/wh/:w/:r` | Admin, WH | Opens `"Move to another place"` modal (Rack/Row/Box/Qty) | Full qty moves main place; partial qty creates extra place |
| `CSV` / `Excel` / `PDF` | `#/prices`, `#/moves`, `#/part/:id`, `#/reports` | Role-scoped | Triggers client-side blob download (e.g., `M2K_ENTERPRISES_FORCE_price_list_for_Sardar_Travels.csv`, 76,136 B) | Zero console/network errors |
| `Rates for` dropdown | `#/prices` | Admin, Acct, Sales | Dynamically adds `Discount %` & `Rate with GST` columns for selected customer | Tested `Sardar Travels` (10%) |
| `Add part` / `Print N labels` | `#/labels` | Admin, WH, Purch | Adds part to print queue, renders live barcode label preview | Stepper `−`/`+` updates count |
| `Where is this part?` + `Find` | `#/wh` | All | Highlights exact Godown, Rack, Row & qty (`Wall rack, row 2 \| 55 pc`) | Tested `A000026050470` |
| `Start a count` / `Finish count` | `#/counts`, `#/cnt/:id` | Admin, WH | Tracks counted vs system qty and ₹ difference value | 45 parts in `PV/26-27/0001` |
| `Save` (Adjustment) | `#/adjust` | Admin, WH | Submits stock/damage adjustment (`> ₹5,000` or stock-less routes to Approval) | Setting qty `0` + empty reason showed `"Write the reason"` (qty `0` not caught first) |

---

## 4. Purchase, Suppliers, Customers & Accounts Controls

| Control / Button | Location | Roles | Action & Result | Validation / Notes |
|---|---|---|---|---|
| `Save purchase` | `#/pinv/new` | Admin, Acct, Purch | Saves company bill to `In transit` (`Taxable + GST`, `Bill total to match`) | Empty bill no → toast `"Enter the bill number"` |
| `Inward` | `#/transit`, `#/grn/new` | Admin, Acct, WH, Purch | Receives transit bill; shortage (`On bill − Received good`) creates company claim; freight shared by value | Left unconfirmed to preserve demo state |
| `Save` (New Customer) | `#/cedit/new` | Admin, Acct, Sales | Creates customer with brand discounts, credit limit/days, salesperson | Empty name → `"Write the name"`; Bad GSTIN `12345` → `"GSTIN does not look right"` |
| `Save` (Vouchers: `rc`, `py`, `ex`, `ct`, `jv`) | `#/voucher/:type` | Admin, Acct | Posts double-entry voucher and updates ledgers | Empty Receipt `0` blocked; Empty Expense → `"Enter the amount"`; Same From/To Contra → `"Choose two different accounts"`; Unbalanced Journal blocked |
| `Match` / `Add voucher` / `Cleared` | `#/reco` | Admin, Acct | Reconciles bank statement lines vs book entries | Updates `Not yet in bank` delta |
| `Lock` / `Unlock` | `#/fy` | Admin | Locks books up to selected date | Read-only notice for Accountant |
| `Approve` / `Reject` | `#/approvals` | Admin | Approves or rejects held SOs (`SO/26-27/0005`, `0006`) and adjustments (`ADJ/26-27/0004`) | Inspected without mutating |
| `Save settings` | `#/settings` | Admin | Saves business, rules, series, staff & transporter settings | Sticky footer overlaps lower Business inputs until scrolled |
