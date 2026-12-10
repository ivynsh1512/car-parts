# 09 — Database Schema & System Architecture Blueprint

> **Note:** The reference application runs client-side from an in-memory JSON store (`data.js`). The relational schema below is **inferred** from all observed modules, forms, ledgers, and workflows, and extended for multi-branch, ACID concurrency, and AI capabilities.

---

## 1. Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    COMPANIES ||--o{ BRANCHES : has
    COMPANIES ||--o{ USERS : employs
    ROLES ||--o{ USERS : assigned_to
    BRANCHES ||--o{ WAREHOUSES : contains
    WAREHOUSES ||--o{ RACK_BINS : organizes

    BRANDS ||--o{ PARTS : manufactures
    CATEGORIES ||--o{ PARTS : classifies
    PARTS ||--o{ PART_VEHICLE_FITMENT : fits
    VEHICLES ||--o{ PART_VEHICLE_FITMENT : compatible_with
    PARTS ||--o{ STOCK_BALANCES : stored_in
    RACK_BINS ||--o{ STOCK_BALANCES : holds
    PARTS ||--o{ STOCK_MOVEMENTS : tracks

    CUSTOMERS ||--o{ CUSTOMER_BRAND_DISCOUNTS : has
    CUSTOMERS ||--o{ QUOTATIONS : receives
    CUSTOMERS ||--o{ SALES_ORDERS : places
    SALES_ORDERS ||--o{ SALES_ORDER_ITEMS : contains
    SALES_ORDERS ||--o{ CHALLANS : fulfills
    CHALLANS ||--o{ CHALLAN_ITEMS : picks
    CHALLANS ||--o| INVOICES : converts_to
    INVOICES ||--o{ INVOICE_ITEMS : bills
    INVOICES ||--o{ SALES_RETURNS : credited_by

    SUPPLIERS ||--o{ PURCHASE_ORDERS : receives
    PURCHASE_ORDERS ||--o{ PURCHASE_ORDER_ITEMS : requests
    SUPPLIERS ||--o{ PURCHASE_BILLS : bills
    PURCHASE_BILLS ||--o{ PURCHASE_BILL_ITEMS : lists
    PURCHASE_BILLS ||--o{ GOODS_RECEIPTS : inwarded_via
    GOODS_RECEIPTS ||--o{ SUPPLIER_CLAIMS : raises

    LEDGERS ||--o{ VOUCHER_ENTRIES : posts
    VOUCHERS ||--o{ VOUCHER_ENTRIES : balances
    USERS ||--o{ AUDIT_LOGS : triggers
    USERS ||--o{ AI_CONVERSATIONS : initiates
    AI_CONVERSATIONS ||--o{ AI_ACTION_LOGS : executes
```

---

## 2. Core Entities & Specifications

### A. Organization, Auth & RBAC
- **`companies`**: `id` (UUID PK), `name`, `tagline`, `gstin` (UNIQUE, 15-char check), `pan`, `state_code` (CHAR 2), `address`, `phone`, `email`, `upi_id`, `bank_details` (JSONB), `invoice_terms` (TEXT), `settings` (JSONB: `dead_stock_days`, `slow_stock_days`, `min_margin_pct`, `overdue_hold_days`, `damage_approval_limit`, `po_approval_limit`, `eway_threshold`).
- **`branches`**: `id` (UUID PK), `company_id` (FK), `name`, `code`, `is_active`.
- **`roles`**: `id` (UUID PK), `company_id` (FK), `name` (`Admin`, `Accountant`, `Salesperson`, `Warehouse staff`, `Purchase manager`), `permissions` (JSONB: 15 boolean flags), `max_discount_without_approval` (DECIMAL(5,2)).
- **`users`**: `id` (UUID PK), `company_id` (FK), `branch_id` (FK), `role_id` (FK), `name`, `email` (UNIQUE), `pin_or_password_hash`, `monthly_sales_target` (DECIMAL(12,2)), `can_login` (BOOLEAN), `is_active` (BOOLEAN), `last_login_at`.

### B. Parts, Compatibility & Inventory
- **`brands`**: `id` (PK), `company_id` (FK), `code` (UNIQUE per company), `name`, `manufacturer`.
- **`categories`**: `id` (PK), `company_id` (FK), `parent_group`, `name`, `default_hsn`.
- **`vehicles`**: `id` (PK), `make`, `model`, `vehicle_type`, `variants` (TEXT[]), `year_from`, `year_to`.
- **`parts`**: `id` (UUID PK), `company_id` (FK), `brand_id` (FK), `category_id` (FK), `default_supplier_id` (FK), `brand_part_no` (NOT NULL), `sku` (UNIQUE per company), `oem_numbers` (TEXT[]), `alt_numbers` (TEXT[]), `interchange_group`, `barcode` (UNIQUE), `name`, `description`, `hsn_code`, `gst_rate` (DECIMAL(4,2)), `mrp_incl_gst` (DECIMAL(12,2)), `purchase_rate_excl_gst` (DECIMAL(12,2)), `company_discount_pct` (DECIMAL(5,2)), `avg_landed_cost` (DECIMAL(12,2)), `last_purchase_cost` (DECIMAL(12,2)), `unit`, `master_pack`, `box_qty`, `min_stock`, `max_stock`, `warranty_months`, `is_active` (soft delete).
  - **Constraint:** `UNIQUE(company_id, brand_id, brand_part_no)`.
  - **Indexes:** GIN index on `oem_numbers`, `alt_numbers`, trigram index on `(brand_part_no, name, barcode)`.
- **`part_vehicle_fitment`**: `part_id` (FK), `vehicle_id` (FK), `variant`, `year_from`, `year_to` (Composite PK).
- **`warehouses`**: `id` (PK), `branch_id` (FK), `name`, `address`.
- **`rack_bins`**: `id` (PK), `warehouse_id` (FK), `rack_code` (`1..25`, `WR`), `what_it_holds`, `row_no`, `box_no`.
- **`stock_balances`**: `id` (PK), `warehouse_id` (FK), `part_id` (FK), `rack_bin_id` (FK), `good_qty` (INT CHECK >= 0), `reserved_qty` (INT CHECK >= 0), `in_transit_qty` (INT), `damaged_qty` (INT), `on_claim_qty` (INT), `warranty_qty` (INT), `is_primary_bin` (BOOLEAN), `version` (INT for optimistic locking).
- **`stock_movements`**: `id` (PK), `company_id` (FK), `warehouse_id` (FK), `part_id` (FK), `rack_bin_id` (FK), `movement_type` (ENUM of 14 observed types), `ref_doc_type`, `ref_doc_id`, `ref_doc_no`, `qty_in`, `qty_out`, `balance_after`, `unit_cost`, `created_by`, `created_at`.

### C. Customers, Sales & Fulfillment
- **`customers`**: `id` (UUID PK), `company_id` (FK), `party_code` (UNIQUE), `business_name`, `customer_type` (`Dealer`, `Retailer`, `Workshop`, `Distributor`, `Fleet`), `gstin`, `state_code`, `billing_address`, `city`, `owner_whatsapp`, `accountant_whatsapp`, `credit_limit` (DECIMAL(12,2)), `credit_days` (INT), `salesperson_id` (FK), `default_transport`, `reminders_enabled` (BOOLEAN), `shipping_addresses` (JSONB).
- **`customer_brand_discounts`**: `customer_id` (FK), `brand_id` (FK NULL for general), `discount_pct` (DECIMAL(5,2)).
- **`quotations`**: `id` (PK), `company_id` (FK), `doc_type` (`QUOTATION`, `PROFORMA`), `doc_no` (UNIQUE), `customer_id` (FK), `status` (`OPEN`, `CONVERTED`, `LOST`), `totals` (JSONB), `created_by`, `created_at`.
- **`sales_orders`**: `id` (PK), `company_id` (FK), `so_no` (UNIQUE), `customer_id` (FK), `salesperson_id` (FK), `status` (`WAITING_APPROVAL`, `OPEN`, `PARTIAL`, `DONE`, `REJECTED`, `CANCELLED`), `hold_reason`, `approved_by`, `approved_at`, `pf_charge`, `transport`, `ship_to`, `note`, `total_amount`.
- **`sales_order_items`**: `id` (PK), `sales_order_id` (FK), `part_id` (FK), `ordered_qty`, `challaned_qty`, `mrp`, `discount_pct`, `gst_rate`, `net_rate_incl_gst`.
- **`challans`**: `id` (PK), `challan_no` (UNIQUE), `sales_order_id` (FK), `customer_id` (FK), `status` (`TO_PICK`, `PICKED`, `INVOICED`, `CANCELLED`), `picker_name`, `cartons`, `picked_at`.
- **`invoices`**: `id` (PK), `company_id` (FK), `series` (`M`, `L`), `invoice_no` (UNIQUE), `challan_id` (FK NULL), `customer_id` (FK), `invoice_date`, `due_date`, `taxable_total`, `cgst_total`, `sgst_total`, `igst_total`, `round_off`, `grand_total`, `paid_amount`, `irn_no` (UNIQUE NULL), `ack_no`, `irn_locked` (BOOLEAN DEFAULT FALSE), `dispatch_status` (`CHECK_PACK`, `LR_PENDING`, `ON_THE_WAY`, `DELIVERED`), `transport`, `lr_no`, `cartons`, `edit_count`.
- **`sales_returns`** & **`warranty_claims`**: Track credit notes (`CN/...`), return reason, goods disposition (`GOOD`, `DAMAGED`, `NOT_RECEIVED`), and 4-stage warranty lifecycle (`WC/...`).

### D. Suppliers, Purchasing & Inward
- **`suppliers`**: `id` (PK), `company_id` (FK), `name`, `gstin`, `state_code`, `city`, `credit_days`, `brand_id`.
- **`purchase_orders`** (`PO/...`), **`supplier_rfqs`** (`RFQ/...`), **`purchase_bills`** (`PB/...`, status `IN_TRANSIT` vs `INWARD_DONE`), **`goods_receipts`** (`GRN/...` with `freight`, `loading`, `other_charges` allocated by line value), **`supplier_claims`** (`CLM/...`), **`purchase_returns`** (`DN/...`).

### E. Accounting, Compliance & AI
- **`financial_years`**: `id` (PK), `company_id` (FK), `label` (`2026-27`), `start_date`, `end_date`, `books_locked_until` (DATE), `is_closed`.
- **`ledgers`**: `id` (PK), `company_id` (FK), `name`, `account_group` (`Asset`, `Liability`, `Income`, `Expense`, `Capital`), `opening_balance`, `linked_entity_type`, `linked_entity_id`.
- **`vouchers`** & **`voucher_entries`**: `voucher_no`, `voucher_type` (`RC`, `PY`, `EX`, `CT`, `JV`, `DN`, `CN`, `RF`), `voucher_date`, `narration`, `is_reconciled`, `bank_cleared_date`; `voucher_entries` enforces `SUM(debit) = SUM(credit)` per voucher via DB constraint/trigger.
- **`bank_statement_lines`**: Imported bank lines matched against `vouchers`.
- **`audit_logs`**: Append-only (`INSERT` only, no `UPDATE`/`DELETE`), `actor_id`, `action`, `entity_type`, `entity_id`, `before_json`, `after_json`, `ip_address`, `created_at`.
- **`ai_conversations`** & **`ai_action_logs`**: `id`, `user_id`, `role_id`, `prompt`, `intent`, `tool_calls` (JSONB), `confirmation_status` (`AUTO_READ`, `PENDING_CONFIRM`, `CONFIRMED`, `REJECTED`), `executed_at`.

---

## 3. Consistency, Backup & Multi-Branch Rules

1. **ACID Stock & Ledger Posting:** Invoicing a challan or confirming a GRN executes inside a single PostgreSQL transaction: locks `stock_balances` rows (`FOR UPDATE`), inserts `stock_movements`, creates `invoices`/`goods_receipts`, and posts balanced `vouchers` + `voucher_entries`.
2. **Backup & Recovery:** Automated daily encrypted `pg_dump` + point-in-time recovery (PITR) WAL archiving to object storage, replacing the unencrypted client-side JSON download.
