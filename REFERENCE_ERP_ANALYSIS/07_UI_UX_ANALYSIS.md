# 07 — UI/UX and Design Analysis

## 1. Visual Design System Observed

| Element | Observation |
|---|---|
| **Typography** | `Onest` (Google Fonts, weights `400`, `500`, `600`, `700`), clean geometric sans-serif with `en-IN` tabular rupee formatting (`₹4,00,801`, `₹13.53 L`). |
| **Color Palette** | High-contrast light theme: crisp white cards (`#FFFFFF`) on soft cool-gray canvas (`#F4F5F7`), primary royal blue (`#1D4ED8` / `#2563EB`) for primary CTAs & active nav, semantic red (`#DC2626`) for negative profit / overdue / out-of-stock, amber for warnings/low stock, and orange/blue stacked chart accents. |
| **Layout & Grid** | **Desktop (`≥1280px`):** `232px` fixed left sidebar + top header + 2-column responsive dashboard grid. **Mobile (`390x844`):** Single-column stacked cards + fixed 5-tab bottom navigation (`Home`, `Parts`, `Sell`/`Challan`, `Stock`, `More`). |
| **Domain-Specific Visuals** | 6-stage chevron pipeline (`Orders moving`), Godown rack fill mini-diagrams, 30-day interactive bar chart, and print-ready Indian GST Tax Invoice + UPI QR layout. |

---

## 2. Observed Usability Strengths

1. **Zero-Clutter Action-First Workflows:** Quick-action pill buttons (`Sales order`, `Make challan`, `Counter bill`, `Purchase entry`, `Inward`, `Receipt`, `Daily report`) sit directly below the KPI card for 1-click task initiation.
2. **Global Omni-Search + Barcode:** Always accessible in the top header; supports part numbers, descriptions, and customer names in one input with instant dropdown results.
3. **Rack-Ordered Picking:** Challan picking lines are sorted by warehouse rack location (`RA 2/1-3`), minimizing godown walking time.
4. **Role-Scoped Simplicity:** Warehouse staff and Salespersons see only the 18–20 screens relevant to their job rather than 56 overwhelming ERP menus.

---

## 3. Usability Issues & Friction Discovered

1. **Sticky Footer Overlap (`#/settings`):** The sticky `Save settings` bar overlaps the lower Business form inputs (`Bank on the bill`, `Account number`) until the user scrolls past them.
2. **Responsive Shell Hydration Glitch:** On initial page load at `1400x900`, the app intermittently rendered the mobile bottom-nav shell until a viewport resize or route change triggered the desktop sidebar.
3. **Native `<input type="date">` Friction (`#/moves`):** Standard HTML date inputs formatted as `MM/DD/YYYY` in browser locale (`12/03/2026`) despite `en-IN` (`DD-MM-YYYY`) everywhere else in tables, and resisted keyboard/automated editing.
4. **Inconsistent Decimal Formatting (`#/tb`):** Trial Balance occasionally renders 1 decimal place (e.g., `5,276.7`) instead of consistent 2-decimal currency (`5,276.70`).
5. **Validation Ordering (`#/adjust`):** Submitting a stock adjustment with `qty = 0` and an empty reason triggered `"Write the reason"` without catching `qty <= 0` first.
6. **No Bulk Multi-Select / Inline Editing on Lists:** Most list views (`#/invoices`, `#/parts`, `#/custs`) require clicking into detail pages rather than offering inline status badges or bulk actions.
7. **No Keyboard-First Data Entry:** Power wholesale billing operators rely on `Tab`/`Enter`/`F2` shortcuts for rapid multi-line invoice entry; the current UI requires mouse clicks for `Add` and `Choose party`.

---

## 4. Design Recommendations for the Replacement ERP

1. **Modern Enterprise Design System:** Clean collapsible sidebar with pinned favorites, command palette (`Ctrl+K` / `Cmd+K`) for instant navigation & SKU lookup, and consistent `DD-MM-YYYY` date pickers across India locale.
2. **Keyboard-Driven Fast Billing Grid:** Spreadsheet-like order/invoice entry (`Tab` across SKU → Qty → Disc% → Auto-add next row) with live stock, last customer price, and margin indicator.
3. **Real-Time Validation & Inline Feedback:** Field-level inline errors (not just fleeting toasts) and strict numeric/quantity validation before form submission.
4. **Accessible & Mobile-First Warehouse Mode:** Dedicated high-contrast, large-tap-target mobile picking & inward receiving mode with continuous camera/Bluetooth barcode scanning.
