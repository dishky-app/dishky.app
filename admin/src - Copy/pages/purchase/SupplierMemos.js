/**
 * SupplierMemos.js — the memos raised against one supplier, shown on the supplier details page.
 * Memos live in the Supplier Memos module (/purchase/memos): this panel lists the supplier's memos with their status, claim and
 * settlement, opens any of them in the module, and starts a new memo for this supplier there.
 */
import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useVenue } from "../../context/VenueContext";
import { StatusBadge } from "../pi-shared/PurchUi";
import { Btn, dateShort, money } from "../pi-shared/InvUi";
import { MemoPriority, memoTypeLabel } from "./SupplierMemoDesk";

export default function SupplierMemos({ supplier }) {
  const { hasModulePermission } = useAuth();
  const { venueParam, venueId } = useVenue();
  const [memos, setMemos] = useState(null); // null = loading, false = not available to this user
  const navigate = useNavigate();
  const canWrite = hasModulePermission("purchaseMemos", "write");

  const load = useCallback(async () => {
    try { setMemos((await api.get("/receiving/memos", { params: { ...venueParam(), supplierId: supplier.id, limit: 50 } })).data.data); }
    catch { setMemos(false); } // no access to memos (or the plan has none)
  }, [supplier.id, venueParam]);
  useEffect(() => { load(); }, [load, venueId]);

  if (memos === false) return null;
  const openCount = (memos || []).filter((m) => ["open", "under_review", "awaiting_supplier"].includes(m.status)).length;
  return (
    <div className="horizontal-form-group">
      <div className="section">
        <div className="section-title"><span>Memos{memos && memos.length ? ` (${openCount} open of ${memos.length})` : ""}</span></div>
        {canWrite && <div style={{ padding: "0 0 10px" }}><Btn type="button" kind="primary" sm onClick={() => navigate(`/purchase/memos?new=${supplier.id}`)}>+ Add memo</Btn></div>}
        {memos === null ? <div className="inv-muted">Loading…</div> : memos.length === 0 ? <div className="inv-empty">No memos about this supplier yet.</div> : (
          <div className="inv-tablewrap"><table className="inv-table">
            <thead><tr><th>Memo</th><th>Type</th><th>Subject</th><th className="inv-num">Claimed</th><th className="inv-num">Settled</th><th>Priority</th><th>Status</th></tr></thead>
            <tbody>{memos.map((m) => (
              <tr key={m.id}>
                <td><Link to={`/purchase/memos?open=${m.id}`} className="clickable">{m.memoNo}</Link><div className="inv-muted">{dateShort(m.createdAt)}</div></td>
                <td>{memoTypeLabel(m.memoType)}</td>
                <td title={m.subject}>{m.subject}{m.overdue && <div style={{ color: "#dc2626", fontSize: 12 }}>Overdue since {dateShort(m.dueDate)}</div>}</td>
                <td className="inv-num">{m.claimAmount ? money(m.claimAmount) : "—"}</td>
                <td className="inv-num">{["resolved", "closed"].includes(m.status) ? money(m.settledAmount) : "—"}</td>
                <td><MemoPriority priority={m.priority} /></td>
                <td><StatusBadge status={m.status} /></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </div>
  );
}
