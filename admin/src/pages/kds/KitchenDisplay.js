/**
 * KitchenDisplay.js — Dishky Admin Panel
 * Kitchen Display System (KDS): the live-service screen. Same orders, three screens for three jobs:
 *
 *   Kitchen — chefs:   "What do I cook next?"            (KdsChef.js)
 *   Service — waiters: "What is ready to take out?"      (KdsService.js)
 *   Board   — manager: "How is every order doing?"       (KdsBoard.js)
 *
 * Reads the live `adminData.orders` (kept current by App's socket listener). Each dish change is saved atomically
 * through POST /orders/items/status, problems through POST /orders/items/flag. Billing, payments and history stay on
 * the Orders page.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { ChefView } from "./KdsChef";
import { ServiceView } from "./KdsService";
import { BoardView } from "./KdsBoard";
import { Clock, ReasonDialog } from "./KdsShared";
import { HelpDialog, ROLES, RolePicker } from "./KdsOnboarding";
import KdsSettings from "./KdsSettings";
import { primeAudio, useArrivals, useKdsActions, useKdsSettings, useLocalPref, useSlowNow, useWakeLock } from "./kdsHooks";
import {
  CANT_MAKE_REASONS, SEND_BACK_REASONS, ST, buildBoard, buildCatalog, buildChef, buildService, buildStats, buildTickets,
  shortId, urgencyOf, waitingSmallOrders, whereOf,
} from "./kdsModel";
import "./KitchenDisplay.css";

const MODES = [["all", "All orders"], ["dine", "Dine in"], ["take", "Take away"]];

const KitchenDisplay = ({ adminData, setAdminData }) => {
  const navigate = useNavigate();
  const { hasModulePermission } = useAuth();
  const canWrite = hasModulePermission("orders", "write");
  const canEditSettings = hasModulePermission("kdsSettings", "write");

  const { settings, save } = useKdsSettings();
  const [role, setRole] = useLocalPref("kds_role", null);          // chef | service | board — remembered per device
  const [station, setStation] = useLocalPref("kds_station", "all"); // a station's tablet can show only its own dishes
  const [dark, setDark] = useLocalPref("kds_dark", false);
  const [big, setBig] = useLocalPref("kds_big", false);
  const [sound, setSound] = useLocalPref("kds_sound", false);
  const [mode, setMode] = useState("all");
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState(null);                       // { type: "role" | "help" | "settings" | "cant" | "back", ... }
  const [fullscreen, setFullscreen] = useState(false);
  const [flowDismissed, setFlowDismissed] = useState(false);
  const rootRef = useRef(null);
  const menuRef = useRef(null);

  const now = useSlowNow(5000);
  const catalog = useMemo(() => buildCatalog(adminData.categories), [adminData.categories]);
  const tickets = useMemo(() => buildTickets(adminData.orders, catalog, settings, now), [adminData.orders, catalog, settings, now]);
  const filters = useMemo(() => ({ station, mode, search }), [station, mode, search]);
  const activeRole = role || "chef";

  const stationNames = useMemo(() => {
    const names = new Set(settings.stations);
    tickets.forEach((t) => t.lines.forEach((l) => names.add(l.station)));
    return [...names];
  }, [settings.stations, tickets]);

  const stats = useMemo(() => buildStats(tickets, now), [tickets, now]);
  const chef = useMemo(() => (activeRole === "chef" ? buildChef(tickets, filters, now) : null), [activeRole, tickets, filters, now]);
  const service = useMemo(() => (activeRole === "service" ? buildService(tickets, filters, settings, now) : null), [activeRole, tickets, filters, settings, now]);
  const board = useMemo(() => (activeRole === "board" ? buildBoard(tickets, filters, now) : null), [activeRole, tickets, filters, now]);
  const waiting = useMemo(() => (activeRole === "chef" ? waitingSmallOrders(tickets, now) : []), [activeRole, tickets, now]);

  const lateKeys = useMemo(
    () => tickets.flatMap((t) => t.lines.filter((l) => (l.status === ST.NEW || l.status === ST.COOKING) && urgencyOf(l, now).level === "late").map((l) => l.key)),
    [tickets, now]
  );
  const { banner, dismissBanner, isFresh } = useArrivals(tickets, sound, lateKeys);
  useWakeLock(true);

  const { run, undo, undoLast, notice, say, flag, sendBack, setRush, dismissNotice } = useKdsActions({ setAdminData, canWrite });
  const act = useCallback((lines, to, label) => run(lines.map((l) => ({ orderId: l.orderId, itemIndex: l.idx, from: l.status, targetMin: l.targetMin })), to, label), [run]);
  const openOrder = useCallback((id) => navigate("/orders", { state: { scrollToOrderId: id, resetFilters: true, mode: "all", status: "all" } }), [navigate]);

  // first visit on this device: ask who is using it
  useEffect(() => { if (role === null) setDialog({ type: "role" }); }, [role]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDown = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setMenuOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [menuOpen]);

  useEffect(() => {
    const onFs = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const toggleSound = () => { if (!sound) primeAudio(); setSound(!sound); };
  const toggleFullscreen = () => {
    const el = rootRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen?.(); else el.requestFullscreen?.().catch(() => { });
  };
  const pickRole = (r) => { setRole(r); setDialog(null); setSearch(""); setMode("all"); };

  const confirmCantMake = async (reason) => {
    const card = dialog.card;
    setDialog(null);
    const ok = await flag(card.portions.map((p) => p.line), { type: "cant_make", reason });
    if (ok) say("Service has been told. Nothing was cancelled or billed.");
  };
  const confirmSendBack = async (reason) => {
    const { line } = dialog;
    setDialog(null);
    await sendBack([line], reason);
  };

  const readyTotal = stats.ready;
  const showFlowBanner = !settings.manualFlow && !flowDismissed;

  return (
    <div ref={rootRef} className={`kds-root${dark ? " kds-dark" : ""}${big ? " kds-big" : ""}`}>
      <header className="kds-top">
        <div className="kds-top-row">
          <div className="kds-brand"><h1>Kitchen display</h1><Clock /></div>

          <div className="kds-roles" role="tablist" aria-label="Screen">
            {ROLES.map((r) => (
              <button key={r.key} type="button" role="tab" aria-selected={activeRole === r.key} className={activeRole === r.key ? "on" : ""} onClick={() => { setRole(r.key); setSearch(""); setMode("all"); }}>
                <span aria-hidden="true">{r.icon}</span> {r.label}
                {r.key === "service" && readyTotal > 0 ? <b className="kds-badge" aria-label={`${readyTotal} ready`}>{readyTotal}</b> : null}
                {r.key === "chef" && stats.toStart > 0 ? <b className="kds-badge kds-badge--blue" aria-label={`${stats.toStart} to start`}>{stats.toStart}</b> : null}
              </button>
            ))}
          </div>

          <div className="kds-summary" aria-label="Kitchen summary">
            <span className="kds-sum st-placed"><b>{stats.toStart}</b> To start</span>
            <span className="kds-sum st-preparing"><b>{stats.cooking}</b> Cooking</span>
            <span className="kds-sum st-service-pickup"><b>{stats.ready}</b> Ready</span>
            <span className={`kds-sum kds-sum-late${stats.late ? " on" : ""}`}><b>{stats.late}</b> Late</span>
          </div>

          <div className="kds-actions">
            <button type="button" className={`kds-tool${sound ? " on" : ""}`} aria-pressed={sound} onClick={toggleSound}>
              <span aria-hidden="true">{sound ? "🔔" : "🔕"}</span> Sound {sound ? "on" : "off"}
            </button>
            <button type="button" className="kds-tool" onClick={toggleFullscreen}>
              <span aria-hidden="true">⤢</span> {fullscreen ? "Exit full screen" : "Full screen"}
            </button>
            <div className="kds-menu-wrap" ref={menuRef}>
              <button type="button" className="kds-tool" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
                <span aria-hidden="true">⋯</span> More
              </button>
              {menuOpen && (
                <div className="kds-menu" role="menu">
                  <button type="button" role="menuitemcheckbox" aria-checked={dark} onClick={() => setDark(!dark)}>Dark mode <b>{dark ? "On" : "Off"}</b></button>
                  <button type="button" role="menuitemcheckbox" aria-checked={big} onClick={() => setBig(!big)}>Larger text <b>{big ? "On" : "Off"}</b></button>
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setDialog({ type: "help" }); }}>How this works</button>
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setDialog({ type: "role" }); }}>Change my job…</button>
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setDialog({ type: "settings" }); }}>Kitchen settings</button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="kds-sub">
          {activeRole !== "chef" && (
            <div className="kds-seg" role="group" aria-label="Order type">
              {MODES.map(([k, label]) => <button key={k} type="button" aria-pressed={mode === k} className={mode === k ? "on" : ""} onClick={() => setMode(k)}>{label}</button>)}
            </div>
          )}
          <div className="kds-search-wrap">
            <input className="kds-search" type="search" placeholder="Find an order, table or dish" aria-label="Find an order, table or dish" value={search} onChange={(e) => setSearch(e.target.value.slice(0, 60))} />
            {search && <button type="button" className="kds-search-clear" aria-label="Clear search" onClick={() => setSearch("")}>✕</button>}
          </div>
          {!canWrite && <span className="kds-readonly" role="status">View only — your role can’t change dishes.</span>}
          {activeRole === "chef" && waiting.length > 0 && (
            <div className="kds-waiting" role="status">
              <strong>Small orders waiting:</strong>
              {waiting.slice(0, 4).map((t) => (
                <button key={t.id} type="button" className={`kds-waiting-chip lvl-${t.worst.level}`} onClick={() => setSearch(shortId(t.id))}>
                  {whereOf(t)} · {t.counts.total} {t.counts.total === 1 ? "dish" : "dishes"} · {t.worst.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {showFlowBanner && (
          <div className="kds-flowbanner" role="status">
            <span>Dishes still start and finish by themselves while the Orders page is open, so this screen may not match what the kitchen is doing.</span>
            {canEditSettings && <button type="button" className="kds-btn kds-btn-sm kds-btn-primary" onClick={() => save({ manualFlow: true })}>Let the kitchen control it</button>}
            <button type="button" className="kds-link" onClick={() => setFlowDismissed(true)}>Hide</button>
          </div>
        )}
      </header>

      {banner && (
        <div className="kds-arrival" role="status">
          <strong><span aria-hidden="true">🔔 </span>{banner.orders.length === 1 ? "New order" : `${banner.orders.length} new orders`}</strong>
          <span>
            {banner.orders.slice(0, 3).map((o) => `${o.table ? `Table ${o.table}` : o.dineIn ? "Dine in" : "Take away"} · ${o.dishes} ${o.dishes === 1 ? "dish" : "dishes"}`).join("   |   ")}
          </span>
          <button type="button" aria-label="Dismiss" onClick={dismissBanner}>✕</button>
        </div>
      )}

      <main className="kds-main">
        {activeRole === "chef" && chef && (
          <ChefView data={chef} stations={stationNames} station={station} setStation={setStation} onAct={act}
            onCantMake={(card) => setDialog({ type: "cant", card })} onClearReport={(lines) => flag(lines, null)} canWrite={canWrite} isFresh={isFresh} />
        )}
        {activeRole === "service" && service && (
          <ServiceView data={service} onAct={act} onSendBack={(line, ticket) => setDialog({ type: "back", line, ticket })}
            onClearFlag={(lines) => flag(lines, null)} onOpenOrder={openOrder} canWrite={canWrite} isFresh={isFresh} />
        )}
        {activeRole === "board" && board && (
          <BoardView cols={board} onAct={act} onRush={setRush} onOpen={openOrder} canWrite={canWrite} isFresh={isFresh} />
        )}
      </main>

      {(undo || notice) && (
        <div className="kds-snack" role="status">
          {notice ? <><span>{notice}</span><button type="button" onClick={dismissNotice}>OK</button></>
            : <><span>{undo.label}</span><button type="button" onClick={undoLast}>Undo</button></>}
        </div>
      )}

      {dialog?.type === "role" && <RolePicker onPick={pickRole} onClose={() => { if (role === null) setRole("chef"); setDialog(null); }} />}
      {dialog?.type === "help" && <HelpDialog onClose={() => setDialog(null)} />}
      {dialog?.type === "settings" && <KdsSettings settings={settings} catalog={catalog} canEdit={canEditSettings} onSave={save} onClose={() => setDialog(null)} />}
      {dialog?.type === "cant" && (
        <ReasonDialog
          title={`Can’t make ${dialog.card.name}?`}
          intro={`Service will see this straight away so they can tell the guest. Nothing is cancelled or billed. Affects ${dialog.card.qty} ${dialog.card.qty === 1 ? "portion" : "portions"}.`}
          reasons={CANT_MAKE_REASONS} confirmLabel="Tell service" danger onConfirm={confirmCantMake} onClose={() => setDialog(null)}
        />
      )}
      {dialog?.type === "back" && (
        <ReasonDialog
          title={`Send ${dialog.line.name} back?`}
          intro={`It goes back to the kitchen to be made again for ${whereOf(dialog.ticket)}.`}
          reasons={SEND_BACK_REASONS} confirmLabel="Send back to kitchen" onConfirm={confirmSendBack} onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
};

export default KitchenDisplay;
