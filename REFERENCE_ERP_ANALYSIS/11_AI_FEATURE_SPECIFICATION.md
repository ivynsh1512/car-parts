# 11 — AI Feature Specification (Business Intelligence & Copilot Layer)

Rather than superficial chatbots, the replacement ERP embeds a **permission-aware AI Business Intelligence & Operations Layer** grounded strictly in real database queries and deterministic calculations.

---

## 1. AI Assistant & Business Manager (Natural-Language Copilot)

### Capabilities
- **Read-Only Analytical Queries (Auto-Executed when Authorized):**
  - *"Which products generated the highest profit this month?"* → Queries `invoice_items` + `avg_landed_cost` (hidden for `Warehouse staff`).
  - *"Which parts have fewer than 5 units in stock?"* → Queries `stock_balances` (`good_qty < 5`).
  - *"Which customers have overdue payments above ₹50,000?"* → Queries `invoices` ageing (`Admin`/`Accountant`/`Salesperson`).
  - *"Compare this month's net profit with last month."* → Deterministic P&L comparison.
- **Actionable Commands (Confirmation-Gated):**
  - *"Prepare a purchase order for Force Motors parts below minimum stock."* → Drafts a PO preview from reorder intelligence and requires explicit user click on **`Confirm & Create PO`**.
  - *"Send payment reminders to customers overdue > 30 days."* → Shows recipient list and requires explicit confirmation before queuing WhatsApp/Email dispatch.

### Non-Negotiable Security & Accuracy Guardrails
1. **Zero Data Fabrication:** LLM never performs mental math or invents rupee/stock figures; all numbers come from parameterized SQL/API tool calls.
2. **Strict RBAC Inheritance:** AI tool calls execute using the authenticated user's JWT/permissions. A `Warehouse staff` user asking *"What is this month's net profit?"* receives an authorization denial.
3. **Two-Step Confirmation for Mutations:** Any inventory, financial, or external communication action requires explicit human confirmation; deletions require secondary confirmation.
4. **Full Auditability:** Every prompt, generated tool call, and confirmation decision is logged in `ai_action_logs`.

---

## 2. AI Inventory Intelligence
- **Demand Forecasting & Stockout Prediction:** Time-series forecasting (e.g., Prophet / gradient-boosted seasonal model) per SKU factoring in vehicle seasonality (monsoon wipers/electricals, harvest tractor parts) and supplier lead times (`Force Motors` vs local).
- **Smart Reorder Sheet:** Enhances `#/reorder` by recommending exact reorder quantities based on `Lead Time Demand + Safety Stock − (Free Stock + In Transit + Open PO)` instead of static `Min/Max` thresholds.
- **Dead & Slow-Moving Capital Recovery:** Identifies dead stock (`> 90 days` idle) and recommends bundle discounts or targeted dealer outreach to free working capital (currently `287` dead SKUs in demo).

---

## 3. AI Sales & Dealer Intelligence
- **Intelligent Cross-Selling & Fitment Bundling:** During `#/sell` order entry, suggests complementary parts for the same vehicle/job (e.g., recommending gaskets/seals/bearings when a crankshaft bearing set `A000040114282` is added).
- **Dealer Churn & Order-Cycle Alerts:** Detects when regular dealers (e.g., `Sorath Auto Traders`) miss their historical reorder cadence and alerts the assigned salesperson (`Jignesh` / `Vipul`).
- **Margin Guardrail Coaching:** Warns when extra brand discounts erode net margin below `Min margin 5%` before submitting for Admin approval.

---

## 4. AI Finance & Anomaly Intelligence
- **Cash-Flow Forecasting (30/60/90 Days):** Projects inflows from historical dealer payment behavior (`credit_days` + actual average days-to-pay) vs. upcoming supplier bill due dates.
- **Anomaly Detection:** Flags unusual price overrides, sudden spike in `Stock less` adjustments, or duplicate supplier bill numbers/amounts before posting.

---

## 5. AI Document Processing (OCR & Extraction)
- **Supplier Bill OCR (`#/pinv/new`):** Upload PDF/photo of a Force Motors / aftermarket supplier tax invoice → extracts `Bill No`, `Date`, `LR No`, `Part Codes`, `Qty`, `Rate`, `Disc%`, `GST` and maps SKUs into the Purchase Entry grid for 1-click verification.
- **Customer Order / WhatsApp List Extraction:** Paste messy WhatsApp text or photo of a handwritten mechanic/dealer parts list → resolves to exact `Brand Part No` / `OEM No` and populates a draft Sales Order or Quotation.
