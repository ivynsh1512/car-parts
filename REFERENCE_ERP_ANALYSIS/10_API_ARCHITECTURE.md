# 10 — API Architecture Specification

The replacement ERP will expose a versioned RESTful JSON API (`/api/v1/...`) backed by strict server-side authentication, RBAC middleware, Zod/Pydantic schema validation, and transactional database operations.

---

## 1. Authentication & Authorization Middleware

1. **Auth Endpoints:**
   - `POST /api/v1/auth/login` — Validates credentials (`email`/`username` + `password`/`PIN`) with Argon2id, enforces rate limiting (5 attempts / 15 min), returns short-lived JWT access token (`15m`) + `HttpOnly; Secure; SameSite=Strict` refresh cookie.
   - `POST /api/v1/auth/refresh` — Rotates refresh token.
   - `POST /api/v1/auth/logout` — Revokes refresh token family.
   - `GET /api/v1/auth/me` — Returns authenticated user profile, role permissions, and branch scope.
2. **Middleware Stack:**
   - `authenticateJWT` → `resolveTenantScope(company_id, branch_id)` → `requirePermission(permission_key)` → `checkBookLock(transaction_date)` (for financial mutations).

---

## 2. Core API Endpoints by Domain

### Dashboard & Search
- `GET /api/v1/dashboard?period=d|m|y` — Role-scoped KPIs, pipeline counts, attention alerts, 30-day chart, best sellers.
- `GET /api/v1/search?q=...` — Unified search across parts (`brand_part_no`, `oem_numbers`, `barcode`, `name`) and parties.

### Sales & Fulfillment
- `POST /api/v1/quotations` | `GET /api/v1/quotations` | `POST /api/v1/quotations/:id/convert-to-order`
- `POST /api/v1/sales-orders` | `GET /api/v1/sales-orders` | `GET /api/v1/sales-orders/:id`
- `POST /api/v1/sales-orders/:id/approve` | `POST /api/v1/sales-orders/:id/reject` (`Admin` only)
- `POST /api/v1/challans` | `PATCH /api/v1/challans/:id/pick` | `POST /api/v1/challans/:id/convert-to-invoice`
- `GET /api/v1/invoices` | `GET /api/v1/invoices/:id` | `PATCH /api/v1/invoices/:id` (blocked if `irn_locked = true` or Accountant past same-day)
- `PATCH /api/v1/invoices/:id/dispatch` (Update LR, cartons, status `ON_THE_WAY` / `DELIVERED`)
- `POST /api/v1/sales-returns` | `GET /api/v1/sales-returns`

### Parts & Inventory
- `GET /api/v1/parts` | `POST /api/v1/parts` | `GET /api/v1/parts/:id` | `PATCH /api/v1/parts/:id` | `POST /api/v1/parts/:id/deactivate`
- `GET /api/v1/vehicles/fitment?make=&model=&year=&variant=`
- `GET /api/v1/price-lists?brand_id=&customer_id=` | `POST /api/v1/price-lists/bulk-mrp`
- `POST /api/v1/parts/import` (dry-run preview + commit) | `GET /api/v1/parts/export?format=xlsx|csv`
- `GET /api/v1/stock` | `POST /api/v1/stock/move` | `GET /api/v1/warehouses/:id/racks`
- `POST /api/v1/physical-counts` | `PATCH /api/v1/physical-counts/:id/items` | `POST /api/v1/physical-counts/:id/finish`
- `POST /api/v1/stock-adjustments` | `POST /api/v1/stock-adjustments/:id/approve`
- `GET /api/v1/stock-movements`

### Purchase & Suppliers
- `GET /api/v1/suppliers` | `POST /api/v1/suppliers` | `GET /api/v1/suppliers/:id/ledger`
- `GET /api/v1/reorder-sheet?supplier_id=&mode=below_min|best_selling`
- `POST /api/v1/purchase-orders` | `POST /api/v1/purchase-bills` (creates In-Transit liability)
- `POST /api/v1/goods-receipts` (inwards transit bill, allocates freight by value, auto-generates shortage claims)
- `GET /api/v1/supplier-claims` | `POST /api/v1/supplier-claims/:id/settle`
- `POST /api/v1/rfqs` | `POST /api/v1/purchase-returns`

### Customers & Warranty
- `GET /api/v1/customers` | `POST /api/v1/customers` | `GET /api/v1/customers/:id` (with `open_bills`, `ledger`, `profit` tabs)
- `GET /api/v1/outstanding?type=receivable|payable` | `POST /api/v1/reminders/send`
- `GET /api/v1/warranty-claims` | `POST /api/v1/warranty-claims` | `PATCH /api/v1/warranty-claims/:id/transition`

### Accounting, GST & Admin
- `GET /api/v1/accounts/summary` | `POST /api/v1/vouchers` | `GET /api/v1/vouchers`
- `GET /api/v1/reports/trial-balance` | `GET /api/v1/reports/profit-loss` | `GET /api/v1/reports/balance-sheet`
- `POST /api/v1/bank-reco/import` | `POST /api/v1/bank-reco/match`
- `GET /api/v1/gst/returns?month=YYYY-MM` | `GET /api/v1/gst/ca-pack` | `GET /api/v1/tally/export`
- `POST /api/v1/e-invoice/:invoiceId/generate` (calls NIC/GSP API, sets `irn_locked = true`)
- `POST /api/v1/financial-year/lock` (`Admin` only)
- `GET /api/v1/reports/:reportSlug` (31 analytical reports) | `GET /api/v1/audit-logs` | `PATCH /api/v1/settings`
