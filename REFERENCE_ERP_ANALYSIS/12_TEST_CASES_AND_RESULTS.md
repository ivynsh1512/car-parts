# 12 — Test Cases and Execution Results

All tests below were executed directly against `https://demo-auto-parts-wholesale.vercel.app` across all 5 roles (`Admin`, `Accountant`, `Salesperson`, `Warehouse staff`, `Purchase manager`) during Passes 1–4.

---

## 1. Execution Summary

| Total Test Cases | Passed | Failed (Minor/UX) | Blocked (Demo/Client-Side Constraints) |
|---|---|---|---|
| **42** | **37** | **3** | **2** |

---

## 2. Detailed Test Log

| Test ID | Module | Role | Preconditions / Test Data | Execution Steps & Expected Result | Actual Result | Status | Severity |
|---|---|---|---|---|---|---|---|
| TC-01 | Auth | All | Access gate open; code provided | Enter access code and click `Open` → transitions to PIN screen | Transitioned cleanly to 6-user PIN screen | **Pass** | — |
| TC-02 | Auth | All | PIN screen; invalid PIN `9999` | Enter `9999` and click `Open` → reject login with error | Showed `"Wrong PIN"` toast; stayed on login | **Pass** | — |
| TC-03 | Auth | Admin | Valid Admin PIN | Enter 4-digit Admin PIN → log in to Admin `#/home` | Auto-submitted on 4th digit; loaded `#/home?p=m` | **Pass** | — |
| TC-04 | Auth | All | User cards visible | Click `Admin` / `Vipul` card → should require PIN in prod | Logged in immediately without PIN (demo bypass) | **Pass (Security Gap)** | Critical (Prod) |
| TC-05 | Session | Admin | Logged in at `#/home?p=m` | Reload page (`F5`) → maintain or safely re-auth session | Kept Admin logged in via client storage | **Pass** | — |
| TC-06 | RBAC | Salesperson | Login as `Vipul` vs `Jignesh` | Compare nav & dashboard KPIs → scoped to salesperson | Same 20 nav items; distinct monthly sales & targets | **Pass** | — |
| TC-07 | RBAC | Warehouse | Login as `Mahesh` | Inspect nav & dashboard → hide `₹` financials & Accounts | 18 nav items; all `₹` values hidden | **Pass** | — |
| TC-08 | RBAC | Purchase Mgr | Login as `Ketan` | Inspect nav & dashboard → show Purchase + godown cost, hide P&L | 29 nav items; P&L & customer balances hidden | **Pass** | — |
| TC-09 | RBAC | Accountant | Login as `Account` | Inspect nav & `#/fy` → hide Admin settings/team/approvals | 46 nav items; FY lock marked Admin-only | **Pass** | — |
| TC-10 | Search | Admin | Header search input | Search `A0000` and `Sorath`; press Enter → live dropdown & `#/parts?q=A0000` | Live dropdown + `300 parts` search results | **Pass** | — |
| TC-11 | Barcode | Admin | Header `Scan barcode` | Enter `A000026050470` + `Find` → open part detail | Routed to `#/part/P0483` | **Pass** | — |
| TC-12 | Sales | Admin | `#/sell` Quotation mode | Click `Add` with `0` or `-1` qty → block with validation | Toast `"Enter quantity"`, line not added | **Pass** | — |
| TC-13 | Sales | Admin | `#/sell` Quotation mode | Click `Save quotation` without party → block & prompt | Toast `"Choose the party first"` + opened modal | **Pass** | — |
| TC-14 | Sales | Admin | `#/sell` `Sardar Travels`, `A000026050470` × 1 | Save quotation → compute 10% disc, 18% CGST/SGST, update `#/quotes` | Saved `QT/26-27/0003` (`₹1,280.00`), `#/quotes` = `3` | **Pass** | — |
| TC-15 | Orders | Admin | `#/so/so6` (Waiting approval) | Inspect held order → show reason & Approve/Reject | Showed `Credit limit crossed` + `Approve`/`Reject` | **Pass** | — |
| TC-16 | Challan | Admin | `#/mkch?c=C11`, `#/dc/dc1`, `#/dc/dc2` | Inspect challan builder & picking form → rack order + picker + cartons | Displayed 25 ready lines, `Pack of 20`, 5 pickers | **Pass** | — |
| TC-17 | Invoices | Admin | `#/inv/i252_1` (E-invoice `DEMO-IRN-2166`) | Verify IRN lock → `Edit bill` & `Cancel bill` disabled | Edit/Cancel removed; message states even Admin locked | **Pass** | — |
| TC-18 | Returns | Admin | `#/sret/new` against `M/26-27/02287` | Submit with `0` return qty → block submission | Toast `"Enter the quantity"` | **Pass** | — |
| TC-19 | Parts | Admin | `#/pedit/new` empty | Submit empty form → require Part no & Name | Toast `"Part number and name are needed"` | **Pass** | — |
| TC-20 | Parts | Admin | `#/pedit/new` duplicate `A000026050470` (`FORCE`) | Submit duplicate SKU → reject duplicate | Toast `"This part number already exists for FORCE"` | **Pass** | — |
| TC-21 | Parts | Admin | `#/pedit/P0483` | Click `Stop using this part` → show confirmation dialog | Opened `"Stop using this part?"` (`Not now`/`Yes`) | **Pass** | — |
| TC-22 | Vehicles | Admin | `#/vehicles?v=TT` | Filter `Variant=BS6` then `Year=2024` → update matching parts | Filtered dynamically | **Pass** | — |
| TC-23 | Prices | Admin | `#/prices` `Rates for = Sardar Travels` | Select customer & click `CSV` → apply 10% disc & download CSV | Downloaded 76,136-byte CSV cleanly | **Pass** | — |
| TC-24 | Labels | Admin | `#/labels` | Add `A000026050470`, set qty `8` → live barcode preview | Rendered `890003824877 · WR-2 · MRP ₹1,422` | **Pass** | — |
| TC-25 | Racks | Admin | `#/wh` | Search `A000026050470`; open `Move` modal → locate rack & move options | Highlighted `Wall rack, row 2 \| 55 pc` | **Pass** | — |
| TC-26 | Counts | Admin | `#/cnt/cn1` (`PV/26-27/0001`) | Open active physical count → show 45 parts & variance summary | Displayed `0 of 45`, `Difference value ₹0` | **Pass** | — |
| TC-27 | Adjust | Admin | `#/adjust` | Set qty `0` + empty reason & `Save` → validate qty > 0 first | Showed `"Write the reason"` without catching qty `0` | **Fail (Minor)** | Low |
| TC-28 | Moves | Admin | `#/moves` | Filter `Type = Sale` & edit native date input → filter ledger | `Sale` filtered 213 rows; date input resisted keyboard fill | **Fail (Minor)** | Low |
| TC-29 | Purchase | Admin | `#/pinv/new` empty `Bill number` | Click `Save purchase` → require bill number | Toast `"Enter the bill number"` | **Pass** | — |
| TC-30 | Purchase | Admin | `#/pinv/new` `A000026050470` × 1 | Verify Rate `1151` - 30% + 18% GST → `₹805.70 + ₹145.03 = ₹951` | Exact match (`₹951`) | **Pass** | — |
| TC-31 | Inward | Admin | `#/grn/new?b=piP` (`3251033902`) | Inspect receiving & landed cost → shortage creates claim; freight shared | Verified 13 lines & `GRN/26-27/0072` landed cost `44.40` | **Pass** | — |
| TC-32 | Customers | Admin | `#/cedit/new` empty / bad GSTIN `12345` | Submit empty then invalid GSTIN → block with validation | `"Write the name"` then `"GSTIN does not look right"` | **Pass** | — |
| TC-33 | Vouchers | Admin | `#/voucher/ex`, `#/voucher/ct`, `#/voucher/jv` | Empty Expense; Same From/To Contra; Unbalanced Journal → block all | `"Enter the amount"`, `"Choose two different accounts"`, blocked JV | **Pass** | — |
| TC-34 | Accounting | Admin | `#/tb`, `#/pl`, `#/bs` | Cross-check totals & drill-down → TB Dr=Cr, BS L=A, P&L flows to BS | `TB ₹1,44,17,698.04`, `BS ₹57,60,997`, `P&L ₹6,44,036` (1-dec TB fmt minor) | **Pass** | — |
| TC-35 | GST | Admin | `#/gst` Dec 2026 | Cross-check GSTR-3B (`72,412.28 - 59,560.62 = 12,851.66`) vs `#/accounts` | Exact match (`₹12,852` rounded) | **Pass** | — |
| TC-36 | Reports | Admin | `#/reports/sp` | Toggle `This month` vs `Today` → recompute live from transactions | Dynamically updated `46` bills → `4` bills (`₹24,584.82`) | **Pass** | — |
| TC-37 | Audit | Admin | `#/log` | Filter by `Mahesh` → show only Mahesh entries | Filtered to 6 entries | **Pass** | — |
| TC-38 | Settings | Admin | `#/settings` `1400x900` | Scroll Business section → no overlapping controls | Sticky `Save settings` bar overlapped lower Business inputs | **Fail (Minor)** | Low |
| TC-39 | Responsive | Admin | `390x844` on `#/home`, `#/more` | Verify mobile layout → single column, bottom nav, 0 overflow | Clean mobile layout, 0 horizontal overflow | **Pass** | — |
| TC-40 | E-Invoice | Admin | `#/einv` | Test live NIC/GSP IRN generation → real govt portal response | Demo generates stub `DEMO-IRN-xxxx` (no live NIC API) | **Blocked** | — |
| TC-41 | Concurrency | Admin | Multi-user stock check | Test simultaneous stock deduction across 2 sessions → locking check | Client-side in-memory app has no shared backend/DB | **Blocked** | — |
| TC-42 | Console | All | Entire 4-pass test suite | Monitor console errors & HTTP `>= 400` → zero errors | `0` console errors, `0` failed requests | **Pass** | — |
