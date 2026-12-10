# 03 — Login, Authentication & Role Analysis

## 1. Authentication Flow

The reference application uses a **two-stage client-side authentication flow** on a single shared URL (`https://demo-auto-parts-wholesale.vercel.app/`):

1. **Stage 1 — Access Code Gate:**
   - Displays heading *"Every part, its place and its price."* and a single input (`Access code`) + `Open` button.
   - Submitting the valid access code transitions client-side (zero XHR/fetch requests) to the PIN Login screen.
2. **Stage 2 — Shared User & PIN Login Screen (`01_pin_login_screen.png`):**
   - Displays company title (`M2K ENTERPRISES / Force Motors spare parts`), a 2×3 grid of **6 user cards**, a single `Enter PIN` numeric password input (`maxlength="6"`), and an `Open` button.
   - **Observed Login Behaviors:**
     - **One-Click Demo Bypass:** Clicking any of the 6 user cards (`data-a="useU:u1"` .. `u6`) **immediately logs in as that user without requiring PIN entry**.
     - **Auto-Submit on 4th Digit:** Typing a valid 4-digit PIN into `Enter PIN` immediately authenticates and routes to `#/home` on the 4th keystroke without clicking `Open`.
     - **Invalid PIN Handling:** Entering an invalid PIN and clicking `Open` displays a floating dark toast (`"Wrong PIN"`) and stays on the login screen with zero network requests.
     - **Session Persistence:** Reloading the page (`F5`) preserves the active logged-in session (stays on `#/home?p=m`) via client-side browser storage rather than resetting to the access gate or login screen.
     - **User Switching / Logout:** Clicking the top-right avatar button (`Your login`) opens a modal showing the user's name, role, `Switch login` button (returns to Stage 2), and `Settings` (Admin only).

---

## 2. Discovered Demo Accounts & Roles

| User ID | Display Name | Role | Dashboard Scope | Notes |
|---|---|---|---|---|
| `u1` | **Admin** | `Admin` | Full company financial + operational KPIs | Full access to all 57 navigation items, approvals, team, settings, backup, and book locking |
| `u2` | **Account** | `Accountant` | Full company financial + operational KPIs | 46 nav items; same-day bill edit rule; cannot lock FY books, approve, manage team, backup, or settings |
| `u3` | **Jignesh** | `Salesperson` | Personal monthly sales target (`₹76,256 / ₹6,00,000`, 15 invoices) + personal order pipeline | 20 nav items (`Sales`, `Parts` subset, `Stock` subset, `Customers`) |
| `u4` | **Mahesh** | `Warehouse staff` | Operational pipeline & rack/stock alerts (all ₹ financials hidden) | 18 nav items (`Sales` fulfillment subset, `Parts` subset, full `Stock`, `Purchase` inward/reorder subset, `Warranty claims`) |
| `u5` | **Ketan** | `Purchase manager` | Operational + godown cost value (`₹13.53 L`) + best-selling qty | 29 nav items (adds `Purchase` full 11 modules, `Catalogue` edit/import, `Daily report`, `Reports`) |
| `u6` | **Vipul** | `Salesperson` | Personal monthly sales target (`₹3,13,158 / ₹5,00,000`, 26 invoices) + personal order pipeline | Same 20 nav items & permissions as `Jignesh`, data-scoped to Vipul |

*(Note: Demo PINs are displayed as hint text on the demo login screen; raw PIN values are omitted from this report per security guidelines.)*

---

## 3. Comprehensive Role & Permission Matrix

Observed module access across the 5 roles (`V` = View, `C` = Create, `E` = Edit, `D` = Delete/Deactivate, `A` = Approve, `X` = Export, `—` = Hidden/No Access):

| Module Group / Module | Admin | Accountant | Salesperson | Warehouse Staff | Purchase Manager |
|---|---|---|---|---|---|
| **Dashboard (`#/home`)** | Full Financial + Ops | Full Financial + Ops | Personal Target + Ops | Ops Only (No ₹) | Ops + Godown Cost (No P&L) |
| **Sales Order / Quote / Proforma** | V, C, E, D, A, X | V, C, E | V, C (Own) | — | — |
| **Counter Bill (`#/sell?k=inv`)** | V, C, X | V, C, X | V, C, X | — | — |
| **Pending Orders (`#/orders`)** | V, E, A | V | V | V | V |
| **Make Challan & Picking** | V, C, E, X | V, C, E, X | V, C | V, C, E, X | V, C, E, X |
| **Invoices (`#/invoices`)** | V, E*, X | V, E* (Same-day), X | V, X | — | — |
| **Dispatch & LR (`#/dispatch`)** | V, C, E | V, C, E | V | V, C, E | V, C, E |
| **Sales Returns (`#/srets`)** | V, C, X | V, C, X | V, C | — | V, C |
| **Not in Stock Yet (`#/back`)** | V | V | V | — | V |
| **Parts Catalogue (`#/parts`)** | V, C, E, D | V | V (No Cost) | V (No Cost) | V, C, E, D |
| **Find by Vehicle (`#/vehicles`)** | V | V | V | V | V |
| **Price Lists (`#/prices`)** | V, E (Bulk MRP), X | V, X | V, X | — | — |
| **Barcode Labels (`#/labels`)** | V, C, X | — | — | V, C, X | V, C, X |
| **Masters & Excel Import** | V, C, E, X | — | — | — | V, C, E, X |
| **Stock & Racks (`#/stock`, `#/wh`)** | V, C, E, X | V, X | V (No Cost) | V, C, E, X (No Cost) | V, X |
| **Physical Count (`#/counts`)** | V, C, E | — | — | V, C, E | — |
| **Adjustment & Damage (`#/adjust`)** | V, C, A | — | — | V, C | — |
| **Movement History (`#/moves`)** | V, X | V, X | — | V, X | V, X |
| **Purchase Desk / Entry / PO / Bills / RFQ / Sups** | V, C, E, A, X | V, C, E, X | — | — | V, C, E, X |
| **In Transit / Inward (GRN) / Claims / Reorder** | V, C, E, X | V, C, E, X | — | V, C, E, X (No ₹) | V, C, E, X |
| **Customers & Dealers (`#/custs`)** | V, C, E | V, C, E | V, C | — | — |
| **Outstanding & Reminders** | V, C, X | V, C, X | V, C | — | — |
| **Warranty Claims (`#/claims`)** | V, C, E, A | — | V | V | V |
| **Accounts, Vouchers, Books, Reco, TB, P&L, BS** | V, C, E, X | V, C, E, X | — | — | — |
| **GST, CA Pack, E-Invoice, Tally** | V, C, X | V, C, X | — | — | — |
| **Financial Year & Lock (`#/fy`)** | V, E (Lock/Unlock) | V (Read-only Lock) | — | — | — |
| **Daily Report & Reports (31)** | V, X | V, X | — | — | V, X |
| **Edited Bills (`#/edits`)** | V, X | V, X | — | — | — |
| **Approvals (`#/approvals`)** | V, A | — | — | — | — |
| **Team, Audit Log, Backup, Settings** | V, C, E, X | — | — | — | — |

*\*Note: Once an E-invoice IRN is generated, `Edit bill` and `Cancel bill` are locked for **all** roles including `Admin`.*

---

## 4. Data Visibility & Authorization Findings

1. **Data Scoping:**
   - **Salesperson (`Jignesh` vs `Vipul`):** Personal monthly sales, target progress, and `Orders moving` counts are scoped per user, whereas `Needs attention`, `Godown` piece counts, `Sales, last 30 days`, and `Best selling parts` remain company-wide.
   - **Financial Redaction:** `Warehouse staff` (`Mahesh`) sees piece counts only (no `₹` values on stock, godown, reorder sheet, or best-selling parts). `Purchase manager` (`Ketan`) sees godown cost (`₹13.53 L`) and purchase prices, but not P&L, customer balances, or sales revenue totals.
2. **Security Gap — UI-Only Enforcement:**
   - Because the reference app is a client-side SPA without a backend API, hiding sidebar links and UI buttons is the only enforcement layer. Direct hash navigation (e.g., `#/accounts` or `#/settings`) or client-side state inspection can bypass UI hiding.
   - **Replacement Requirement:** Every permission in `#/team` (15 boolean flags + discount approval threshold + book lock + IRN immutability) **must** be enforced via server-side RBAC middleware and database-level constraints.
