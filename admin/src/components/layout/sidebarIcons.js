/* Sidebar icons that replace the shared PNGs, so every menu entry has its own picture.
   Drawn as 24x24 line icons in the same dark grey as the PNG set; exported as data-URIs so they drop straight into <img src>. */
const c = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;
const wrap = (inner) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#3b3b3b" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`)}`;
const p = (d) => `<path d="${d}"/>`;
const BOX = p("M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8");

export const SIDEBAR_ICONS = {
  "Daily Opening": wrap(p("M3 18h18M6 18a6 6 0 0112 0M12 5v3M5 10l1.8 1.8M19 10l-1.8 1.8")),
  "Daily Closing": wrap(p("M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z")),
  "Memos": wrap(p("M5 4h14v11l-5 5H5zM14 20v-5h5M8 9h8M8 13h4")),
  "Trial Dishes": wrap(p("M9 3h6M10 3v6L5 19a1.5 1.5 0 001.3 2h11.4A1.5 1.5 0 0019 19l-5-10V3M7.5 15h9")),
  "Waste & Shortage": wrap(p("M12 3l10 18H2zM12 10v5M12 18v.5")),
  "All Waste": wrap(p("M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3")),
  "Waste Report": wrap(p("M12 3v9h9a9 9 0 11-9-9zM15 3.5A9 9 0 0120.5 9H15z")),
  "Money Shortage": wrap(p("M3 7a2 2 0 012-2h13v4M3 7v11a2 2 0 002 2h15V9H5a2 2 0 01-2-2zM15 14.5h3M8 15h3")),
  "Suppliers": wrap(p("M2 6h11v10H2zM13 9h5l3 3v4h-8") + c(6, 19, 1.7) + c(17, 19, 1.7)),
  "Purchase": wrap(c(9, 20, 1.3) + c(18, 20, 1.3) + p("M2 3h3l2.5 12h11L21 7H6")),
  "Purchase Orders": wrap(p("M5 8h14l-1 12H6zM9 8a3 3 0 016 0")),
  "Goods Receipts": wrap(p("M3 13h5l1 3h6l1-3h5M3 13l3-8h12l3 8v6H3zM12 4v5M9.5 7L12 9.5 14.5 7")),
  "Goods Return": wrap(p("M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3")),
  "Supplier Memos": wrap(p("M4 4h16v12H9l-5 4zM8 9h8M8 12h5")),
  "Supplier Invoices": wrap(p("M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6")),
  "Supplier Payments": wrap(p("M3 6h18v12H3zM3 10h18M7 15h4")),
  "Credit Accounts": wrap(p("M5 4h12a2 2 0 012 2v14H7a2 2 0 01-2-2zM5 18a2 2 0 012-2h12M9 8h6")),
  "Purchase Reports": wrap(p("M4 20V10M10 20V4M16 20v-8M22 20H2")),
  "Purchase Settings": wrap(p("M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6")),
  "Inventory": wrap(p("M3 10l9-6 9 6v10H3zM8 20v-6h8v6")),
  "Inventory Items": wrap(BOX),
  "Storage Locations": wrap(p("M3 9l2-5h14l2 5M3 9h18v11H3zM9 13h6")),
  "Stock Overview": wrap(p("M12 3l9 4.5-9 4.5-9-4.5zM3 12l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5")),
  "Inventory Alerts": wrap(p("M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4")),
  "Stock Audits": wrap(p("M9 4h6v3H9zM7 5H5v16h14V5h-2M8.5 14l2.5 2.5L16 11")),
  "Events": wrap(p("M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M12 13.5l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3z")),
  "Users": wrap(p("M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20v-1.5A4.5 4.5 0 017 14h4a4.5 4.5 0 014.5 4.5V20M16 4.3a3.5 3.5 0 010 6.4M18.5 14.3A4.5 4.5 0 0121.5 18.5V20")),
  "Attenders": wrap(p("M12 3a4 4 0 100 8 4 4 0 000-8zM5 21v-2a5 5 0 015-5h4a5 5 0 015 5v2")),
  "Reports": wrap(p("M4 20V10M10 20V4M16 20v-8M22 20H2")),
  "Venues": wrap(p("M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11z") + c(12, 10, 2.5)),
  "Website": wrap(c(12, 12, 9) + p("M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18")),
  "Theme Settings": wrap(p("M12 3a9 9 0 100 18c1.2 0 2-.8 2-1.8 0-1.2-1-1.4-1-2.4 0-.8.7-1.3 1.5-1.3H17a4 4 0 004-4c0-4-4-8.5-9-8.5z") + c(7.5, 11, 1) + c(10, 7.5, 1) + c(15, 7.5, 1)),
  "Email Templates": wrap(p("M3 5h18v14H3zM3 6l9 7 9-7")),
  "Documents": wrap(p("M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h7")),
};
