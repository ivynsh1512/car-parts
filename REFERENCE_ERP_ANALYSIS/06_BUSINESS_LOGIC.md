# 06 — Business Logic & Domain Rules

This document captures the verified business logic, mathematical formulas, state machines, and accounting/inventory rules observed in the reference Auto Parts Wholesale ERP.

---

## 1. Pricing, Discounts & GST Calculation Logic

1. **MRP-Inclusive Wholesale Pricing:**
   - All parts store **MRP (GST included)** and **Purchase Rate (GST extra)** + **Company Discount %** (default `30%`).
   - Example verified on `A000026050470` (MRP `₹1,422`, Purchase rate `₹1,151`, Company disc `30%`, GST `18%`):
     - Purchase Net Rate = `1,151 × (1 − 0.30) = ₹805.70`.
     - Purchase GST (IGST 18% from MP to GJ) = `805.70 × 0.18 = ₹145.03` → Bill Total = `₹951` (rounded).
   - **Customer-Specific Brand Discounts:**
     - Each customer has a `General %` plus brand-specific overrides (`FORCE %`, `JHI %`, `SC %`, `GULF %`).
     - Discount is applied directly to **MRP (GST included)**: e.g., `Sardar Travels` (`10%` on `FORCE`) → `₹1,422 × 0.90 = ₹1,279.80` (rounded to `₹1,280` on 1 pc).
2. **GST Tax Split (Intra-State vs. Inter-State):**
   - Company State = `Gujarat (24)`.
   - **Intra-State (Customer State = Gujarat `24`):** Splits GST equally into `CGST` (9%) + `SGST` (9%) and `IGST = 0.00`.
     - Verified on `QT/26-27/0003` (`Sardar Travels`, Gujarat): `Taxable = ₹1,084.58`, `SGST = ₹97.61`, `CGST = ₹97.61`, `Other(+-) = +0.20`, `Grand Total = ₹1,280.00`.
   - **Inter-State (Supplier State = Madhya Pradesh `23`):** Applies full `IGST` (18%).
     - Verified on `PB/26-27/0073` (`Force Motors Ltd, Pithampur`, MP `23`): `Taxable = ₹22,204.00`, `IGST = ₹3,996.72`, `Total = ₹26,201`.
3. **Invoice Series Rules:**
   - **Series `M`:** Out-of-town credit/B2B invoices; linked to a Delivery Challan (`M/26-27/02288` → `M/26-27/02287`).
   - **Series `L`:** Local / Counter cash bills (`L/26-27/00286`).
4. **Margin & Profit Calculation:**
   - Line margin % is computed against **Average / Landed Cost** vs **Net Selling Price (before GST)**.
   - Dashboard `Profit` = `Sales (before GST) − Cost of parts − Expenses` (plus any other income/round-off).

---

## 2. Order-to-Cash (O2C) & Fulfillment State Machine

```
[Quotation / Proforma] --(Make order)--> [Sales Order]
                                              |
        +---(Credit limit / Overdue > 15d / Extra disc > 5%)---> [Waiting Approval] --(Admin Approve)--> [Open / Ready]
        |
        +---(Stock available)---> [Stock Ready] --(Make challan)--> [Challan: To Pick]
        |                                                                |
        +---(Stock short)-------> [Waiting Stock / Backorder]            v (Rack-ordered picking + Cartons + Picker)
                                                                 [Challan: Picked]
                                                                         |
                                                                         v (Make invoice)
                                                                 [Invoice (M/L)] ---> [Check & Pack] ---> [LR Pending] ---> [On the Way] ---> [Delivered]
```

- **Credit & Discount Approval Triggers (from `#/settings` & `#/approvals`):**
  - Order held if customer has overdue bills above `15 days`, credit limit crossed, or salesperson applies extra discount above `5%` (`Discount allowed without approval, %`).
  - Only `Admin` can `Approve` or `Reject` held orders.

---

## 3. Procure-to-Pay (P2P) & Landed Cost Logic

1. **Two-Step Purchase Receiving (`Purchase Entry` → `Inward / GRN`):**
   - Entering a supplier bill (`#/pinv/new`) posts the financial liability (`To pay`) and puts quantities into **`In transit`** (cannot be billed to customers yet).
   - Performing **`Inward` (`#/grn/new`)** moves good pieces into Godown/Rack stock.
   - **Shortage / Damage Claim Rule:** Full bill quantity is accounted for GST ITC matching; any difference (`On bill − Received good`) automatically generates a **Claim to Company** (`CLM/26-27/...`) tracked until `Piece came` or `Settled`.
   - **Landed Cost Allocation:** `Freight + Loading + Other` charges entered during GRN are apportioned across all received items **by value**, updating each part's `Landed cost` and `Average cost` (verified on `GRN/26-27/0072`: Rate `₹44.14` → Landed cost `₹44.40`).

---

## 4. Inventory, Returns & Warranty Logic

- **Stock Buckets:** `Total Pieces`, `Reserved` (on open challans/orders), `Free / Can be billed`, `In transit`, `On claim`, `Damaged`, `Warranty`.
- **Movement Classification (`#/settings`):**
  - `Fast` (high velocity), `Slow` (no/low movement > `45 days`), `Dead` (no movement > `90 days`).
- **Sales Returns (`#/srets`):** Credit note requires disposition per line: `Good, back to stock`, `Damaged`, or `Not received back`.
- **Warranty Claims (`#/claims`):** 4-stage lifecycle (`Claim` → `Customer settled` [replacement/CN/reject] → `With supplier` → `Settled` [replacement came / CN came / supplier rejected]).
- **Stock Adjustments (`#/adjust`):** Adjustments above `₹5,000` (or `Stock less` / damage) route to `Admin` approval (`ADJ/26-27/0004`).

---

## 5. Accounting, GST & Compliance Rules

- **Double-Entry Integrity:** Every invoice, purchase bill, credit/debit note, and 8 voucher types (`Receipt`, `Payment`, `Expense`, `Contra`, `Journal`, `Debit note`, `Credit note`, `Refund`) updates double-entry ledgers. Verified: Trial Balance `Dr = Cr = ₹1,44,17,698.04`; Balance Sheet `Liabilities = Assets = ₹57,60,997`; P&L Net Profit `₹6,44,036` flows directly into Capital on Balance Sheet.
- **Bill Edit & Immutability Rules (`#/edits`, `#/inv/:id`):**
  - `Accountant`: can edit a bill **only on the same day**.
  - `Admin`: can edit on **any day**.
  - **E-Invoice Lock:** Once an IRN is generated (`DEMO-IRN-xxxx`), **no user (not even Admin)** can edit or cancel the bill; adjustments must use a Sales Return / Credit Note.
- **Period Locking (`#/fy`):** Only `Admin` can lock/unlock books up to a specified date.
