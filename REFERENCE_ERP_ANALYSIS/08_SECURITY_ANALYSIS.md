# 08 — Technical and Security Analysis

## 1. Observed Technical Architecture

| Layer | Verified Observation / Inference |
|---|---|
| **Hosting & Delivery** | Static site hosted on **Vercel** (`https://demo-auto-parts-wholesale.vercel.app`), `x-robots-tag: noindex`. |
| **Frontend Stack** | **Vanilla HTML5 / CSS3 / ES6+ JavaScript SPA** (no React, Vue, or Angular). Uses hash routing (`#/home`, `#/inv/:id`, etc.) and custom `data-a` (action), `data-s` (submit), and `data-go` (route) declarative DOM bindings. |
| **Code Modularity** | 12 domain JS modules (`core.js?v=4`, `data.js?v=3`, `inv.js?v=3`, `parts.js?v=3`, `sales.js?v=3`, `stock.js?v=3`, `buy.js?v=3`, `inward.js?v=3`, `money.js?v=3`, `office.js?v=3`, `daily.js?v=3`, `pack.js?v=3`) + `ui.css?v=3`. |
| **Client-Side Libraries** | `qrcode.min.js` (QR/UPI), `jspdf.umd.min.js` (PDF generation), `xlsx.full.min.js` (Excel `.xlsx` & `.csv` import/export). |
| **Network & Backend** | **Zero backend API/XHR/fetch calls** observed during login, CRUD, reporting, or navigation. All data (`~1,497 KB` JSON) is loaded from `data.js` and persisted locally in browser storage. |
| **Console Health** | **0 console errors** and **0 HTTP `>= 400` responses** across all 4 test passes and 5 roles. |

---

## 2. Security Audit Findings (Reference Application)

> **Note:** All security observations below are derived from normal black-box UI and network inspection without attempting exploitation or accessing proprietary source internals.

| Severity | Finding | Observed Impact | Required Mitigation in Replacement |
|---|---|---|---|
| **Critical** | **No Server-Side Authentication or Backend** | All authentication, data, and business logic execute client-side; no real session tokens (`HttpOnly` cookies / JWT) exist. | Build a server-side API (REST/GraphQL) with `Argon2id`/`bcrypt` password/PIN hashing, `HttpOnly` refresh tokens, and short-lived JWTs. |
| **Critical** | **One-Click Passwordless Role Login** | Clicking any user card (`Admin`, `Account`, etc.) logs in immediately without verifying the PIN. | Remove passwordless user switching in production; require credentials + optional MFA for `Admin`/`Accountant`. |
| **Critical** | **UI-Only RBAC Enforcement** | Roles (`Salesperson`, `Warehouse`, etc.) only hide sidebar/dashboard elements; no server-side authorization exists. | Enforce granular RBAC middleware on **every** API endpoint and row-level data scope (e.g., Salesperson own targets/orders). |
| **High** | **Client-Side Financial & Audit Integrity** | `Edited bills`, `Activity log`, `Book lock`, and `E-invoice IRN lock` are stored in mutable browser state. | Store audit logs in an append-only DB table; enforce `irn_locked` and `books_locked_until` checks inside DB transactions. |
| **High** | **No Rate Limiting / Brute-Force Protection** | Unlimited wrong PIN attempts (`9999`) are allowed with only a toast message. | Implement IP + account lockout/exponential backoff after 5 failed login attempts. |
| **Medium** | **Stubbed External Integrations** | E-invoice (`DEMO-IRN-xxxx`), WhatsApp reminders, and UPI QR are client-side stubs with no signed webhooks or GSP credentials. | Integrate authenticated NIC/GSP E-invoice APIs, Meta WhatsApp Cloud API, and server-verified payment links. |
| **Medium** | **Unencrypted Client Backup (`1,497 KB`)** | Full business/customer/financial dataset can be exported/wiped (`Start blank`) from `#/backup` in browser. | Restrict backups to encrypted server-side snapshots (S3/GCS with KMS) accessible only to `Admin` with 2FA. |

---

## 3. Non-Functional Requirements for Replacement

1. **Multi-Tenant / Multi-Branch Isolation:** Enforce `company_id` and `branch_id` scoping at the database/ORM query layer.
2. **ACID Transactions & Concurrency Control:** Use `SELECT ... FOR UPDATE` or optimistic locking (`version` column) during challan picking, invoicing, and stock adjustments to prevent negative stock under concurrent users.
3. **Immutable Compliance:** Once an E-invoice IRN is generated or an accounting period is locked, database triggers/service guards must reject `UPDATE`/`DELETE` mutations.
