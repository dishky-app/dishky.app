/**
 * PageBack.js — Dishky Admin Panel
 * The round chevron back button shown in every page header, before the collapse button (back · collapse · title) — same design as the
 * Dish / Ingredient details pages (`.back-btn`). It hides itself on the pages that already draw
 * their own back button (details pages), so a header never shows two.
 */
import { goBack as goBackTo } from "../utils/goBack";
import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./PageBack.css";

const OWN_BACK = [
  /^\/(profile|todo|users-loyalty-settings|staff-chat)$/,
  /^\/(inventory|purchase)\/(suppliers|items|orders|receipts|returns|invoices|payments|audits)\/[^/]+$/,
  /^\/(ingredients|favourites|payments|reservations|celebrations|prebookings|catering|orders|users|staff|offers|support|audit-logs|documents|trial-dishes|memos)\/[^/]+$/,
  /^\/dishes\/[^/]+\/[^/]+$/,
  /^\/(waste\/all|daily-opening|daily-closing)\/[^/]+$/,
  /^\/website\/editor\/[^/]+$/,
  /^\/email-templates\/[^/]+\/edit$/,
];

export default function PageBack() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (OWN_BACK.some((re) => re.test(path))) return null;
  // opened in a new tab / first page of the session → nothing to go back to, so go to the dashboard
  const goBack = () => goBackTo(navigate, "/");
  return (
    <div className="header-back-col">
      <button type="button" className="back-btn page-back" onClick={goBack} aria-label="Back"
        data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title="Back" />
    </div>
  );
}
