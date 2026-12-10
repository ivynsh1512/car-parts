# 13 — Missing Features, Bugs & Proposed Improvements

## 1. Missing Enterprise Capabilities (Compared to Production Wholesale ERP)

| Area | Missing in Reference App | Recommended Implementation |
|---|---|---|
| **Backend & Multi-User** | No server, no database, no concurrent user locking | PostgreSQL + ACID transactions + WebSocket real-time pipeline updates |
| **Security & Auth** | Client-side-only PINs, one-click user bypass, UI-only RBAC | Argon2id auth, JWT + HttpOnly refresh cookies, server RBAC middleware, MFA |
| **Live Government APIs** | Stubbed `DEMO-IRN-xxxx` & E-way bill | Live NIC/GSP E-invoice & E-way bill API + GSTN GSTR-2B auto-reconciliation |
| **Messaging & Payments** | Client-side WhatsApp/UPI stubs | Meta WhatsApp Cloud API (invoices, LRs, reminders) + Payment Gateway webhooks |
| **B2B Dealer Portal** | Dealers cannot log in to self-serve | Dedicated Dealer Portal (view live stock, place orders, download statements/invoices) |
| **Inventory Depth** | No batch/lot/expiry tracking (needed for oils/lubricants like `GULF`, batteries) | Optional batch/serial/expiry tracking per category + multi-warehouse stock transfers |
| **Purchase Receiving** | Single-shot GRN per bill; no multi-branch PO consolidation | Partial GRN across multiple deliveries + automated backorder arrival alerts |
| **AI Intelligence** | None | Natural-language AI Copilot, Supplier Bill OCR, Demand/Reorder Forecasting, Cross-sell |

---

## 2. Observed Bugs & Minor Friction in Reference App

1. **Sticky Footer Overlap (`#/settings`):** Sticky `Save settings` bar covers lower Business form inputs (`Bank on the bill`, `Account number`) until scrolled past.
2. **Validation Ordering (`#/adjust`):** Submitting qty `0` with empty reason triggers `"Write the reason"` without rejecting `0` quantity first.
3. **Date Input Friction (`#/moves`):** Native `<input type="date">` displays `MM/DD/YYYY` instead of `DD-MM-YYYY` and resists keyboard/automated editing.
4. **Trial Balance Decimal Formatting (`#/tb`):** Occasional 1-decimal output (e.g. `5,276.7`) instead of consistent 2-decimal currency (`5,276.70`).
5. **Responsive Shell Hydration:** Initial load at `1400x900` intermittently retained mobile bottom nav until resize/navigation.

---

## 3. High-Impact Workflow Improvements

1. **Keyboard-First Fast Billing Grid:** Allow `Tab`/`Enter` row creation in `#/sell` without mouse clicks for high-volume counter & phone orders.
2. **Mobile Barcode Picking & Inward Verification:** Enforce barcode scan confirmation during challan picking (`#/challans`) to eliminate `Wrong part sent` returns (currently top return reason in `#/srets`).
3. **Dry-Run Import Previews:** Show SKU match/mismatch diff before committing Excel orders (`#/sell`) or bulk catalogue updates (`#/import`).
4. **Automated Dunning Schedule:** Replace manual `Send` clicks in `#/remind` with configurable WhatsApp/Email schedules (T-3 days, Due, +7d, +15d, +30d).
