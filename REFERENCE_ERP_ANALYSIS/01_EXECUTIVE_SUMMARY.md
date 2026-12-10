# 01 — Executive Summary

## 1. Project Overview

This document presents the complete reverse engineering and functional analysis of the reference Auto Parts Wholesale ERP application (`https://demo-auto-parts-wholesale.vercel.app`), branded in the demo as **M2K ENTERPRISES — Force Motors spare parts** (`Auto parts wholesale software`).

The purpose of this analysis is to capture every module, user role, business workflow, calculation rule, UI/UX pattern, technical/security characteristic, and functional gap so we can architect and build an independent, enterprise-grade Auto Parts Wholesale ERP with meaningful AI capabilities.

---

## 2. Reference Application Snapshot

| Attribute | Observed Detail |
|---|---|
| **Reference URL** | `https://demo-auto-parts-wholesale.vercel.app` |
| **Demo Company** | M2K ENTERPRISES (Force Motors spare parts wholesaler, Ahmedabad, Gujarat — GSTIN `24BUSPS1823E1ZI`) |
| **Architecture** | Pure client-side Vanilla HTML/CSS/JS Single-Page Application (SPA) with hash routing (`#/...`) and static JS domain modules (`core.js`, `data.js`, `inv.js`, `parts.js`, `sales.js`, `stock.js`, `buy.js`, `inward.js`, `money.js`, `office.js`, `daily.js`, `pack.js`) |
| **Client-Side Libraries** | `qrcode.min.js` (QR/UPI generation), `jspdf.umd.min.js` (PDF export), `xlsx.full.min.js` (Excel import/export) |
| **Backend / Persistence** | Zero backend API/XHR calls observed; runs 100% client-side in-memory/browser storage with a `1,497 KB` JSON backup/restore capability |
| **Authentication** | Access-code gate (1st screen) followed by a 6-user / 5-role quick-select + numeric PIN login screen |
| **Discovered Modules** | **57** total navigation items (**1** Dashboard + **56** functional modules across **7** domain groups) |
| **Discovered Roles** | **5** distinct roles (`Admin`, `Accountant`, `Salesperson`, `Warehouse staff`, `Purchase manager`) across **6** demo user accounts |
| **Financial & Tax Scope** | Indian GST-compliant wholesale billing (CGST/SGST intra-state vs. IGST inter-state), dual invoice series (`M` out-of-town with challan, `L` local), E-invoice (IRN) & E-way bill, GSTR-3B / B2B / B2C / HSN / GSTR-9, CA Pack, Tally XML export, Double-entry Trial Balance, P&L, and Balance Sheet |

---

## 3. Key Findings & Assessment

### Strengths of the Reference System
1. **Deep Domain Fit for Indian Auto Parts Wholesale:**
   - Models the real-world wholesale lifecycle: `Sales Order` → `Approval (Credit/Discount)` → `Make Challan` → `Rack-Ordered Picking` → `Invoice (Series M/L)` → `Check & Pack` → `LR & Dispatch` → `Payment/Receipt` → `GST/E-Invoice`.
   - Supports **brand-wise customer discounts on MRP**, **rack/row/box bin locations**, **shortage claims against supplier bills during inward (GRN)**, **freight landed-cost allocation**, and **vehicle make/model/year/variant compatibility**.
2. **Cohesive Accounting Integration:**
   - Trial Balance (`₹1,44,17,698.04` Dr = Cr), Profit & Loss (`₹6,44,036` Net Profit), and Balance Sheet (`₹57,60,997` Liabilities = Assets) reconcile cleanly across tested views.
   - E-invoice IRN locking enforces immutability (`Edit bill` and `Cancel bill` removed even for Admin once IRN is generated, requiring Credit Notes for adjustments).
3. **Role-Tailored Dashboards & Views:**
   - Hides financial/margin data from `Warehouse staff` and `Purchase manager` (on dashboard/best-selling), scopes `Salesperson` KPIs to personal targets (`Vipul` vs `Jignesh`), and restricts `Accounts` & `Office` administration appropriately.

### Critical Gaps & Limitations
1. **No Real Backend / Multi-User Persistence:**
   - Everything runs client-side in browser memory/storage; concurrent multi-user operations, real-time stock locking, server-side authorization, and durable database transactions do not exist.
2. **Client-Side-Only Security:**
   - Access code, PINs, role checks, and approval rules are enforced solely in client-side JS; clicking a user card bypasses PIN entry completely (`one-click demo login`).
3. **Missing Enterprise & Modern Capabilities:**
   - No real GSTN/NIC E-invoice API integration (uses `DEMO-IRN-xxxx` stubs), no real WhatsApp Business API (client-side intent/message stubs), no multi-currency, no automated bank feeds, no batch/serial/expiry tracking for lubricants/batteries, and no AI intelligence layer.
4. **Minor UI/Validation Friction:**
   - Sticky `Save settings` bar overlaps lower Business fields on `#/settings`.
   - Some Trial Balance numbers format to 1 decimal place instead of 2.
   - Native `<input type="date">` controls exhibit inconsistent programmatic/keyboard entry behavior.
   - Adjustment form (`#/adjust`) validates empty reason before validating `0` quantity.
   - Responsive sidebar switch intermittently retains mobile bottom nav on initial wide load until viewport resize/re-navigation.

---

## 4. Summary Metrics (Development Readiness Snapshot)

| Metric | Count / Status |
|---|---|
| **Discovered Modules** | 57 (1 Dashboard + 56 Modules across 7 Groups) |
| **Accessible Pages / Routes** | 65+ distinct hash routes (`#/home`, module lists, detail views, sub-builders) |
| **Login Panels** | 2-step single login flow (Access Code Gate → Shared 6-User/5-Role PIN Screen) |
| **Identified Roles** | 5 (`Admin`, `Accountant`, `Salesperson`, `Warehouse staff`, `Purchase manager`) |
| **Tested Functional Controls** | 85+ controls, forms, filters, exports, and workflows |
| **Executed Test Cases** | 42 (37 Passed, 3 Minor/UX Failures, 2 Blocked by client-side/demo constraints) |
| **Critical Security Concerns** | Client-side-only auth & RBAC, one-click passwordless user-card login, no server-side validation/audit immutability, no CSRF/rate-limiting/token expiry |
| **Development Readiness** | **Ready for Architecture & Implementation** (pending client clarification on multi-branch scope, live GSTN/NIC GSP vendor, WhatsApp provider, and Tally/ERP migration needs) |
