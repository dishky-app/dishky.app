import { useToast } from "../../useToast";
import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import "./Topbar.css";
import notification from "../../icon/notification.png";
import chat from "../../icon/chat.png";
import phone from "../../icon/phone.png";
import bellSound from "../../assets/sounds/bell.mp3";
import socket from "../../socket";
import api from "../../api";
import { useAuth } from "../../context/AuthContext";
import { getAvatarColor } from "../../utils/avatarColor";
import { useVenue } from "../../context/VenueContext";
import CustomDropdown from "../CustomDropdown";
import usePopupAnimation from "../../hooks/usePopupAnimation";
import { fmtDate as sharedFmtDate, fmtTime as sharedFmtTime } from "../../utils/dateUtils";

const EMPTY_ARR = []; // stable fallback, so `x || EMPTY_ARR` keeps the same identity between renders (hook dependencies)

/* ─────────────────────────────────────────────────────────────────────────────
   HELPERS
───────────────────────────────────────────────────────────────────────────── */
const TODAY = new Date();
TODAY.setHours(0, 0, 0, 0);

function isToday(dateStr) {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  d.setHours(0, 0, 0, 0);
  return d.getTime() === TODAY.getTime();
}

function isFuture(dateStr) {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  d.setHours(0, 0, 0, 0);
  return d.getTime() >= TODAY.getTime();
}

function toDateTime(dateStr, timeStr) {
  if (!dateStr) return null;
  const [h = "00", m = "00"] = (timeStr || "").split(":");
  const dt = new Date(dateStr);
  dt.setHours(Number(h), Number(m), 0, 0);
  return dt;
}

function formatCountdown(ms) {
  if (ms <= 0) return "Now";
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const min = Math.floor((totalSec % 3600) / 60);
  const sec = totalSec % 60;
  const hh = String(h).padStart(2, "0");
  const mm = String(min).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return `${hh}h ${mm}m ${ss}s`;
}

function formatDate(dateStr) {
  if (!dateStr) return "";
  return sharedFmtDate(dateStr);
}

function formatTime(timeStr) {
  if (!timeStr) return "";
  return sharedFmtTime(timeStr);
}

const TYPE_META = {
  reservation: { label: "Reservation", short: "R", route: "/reservations", color: "#7c3aed" },
  prebooking: { label: "Pre-Booking", short: "PB", route: "/prebookings", color: "#0891b2" },
  catering: { label: "Catering", short: "C", route: "/catering", color: "#d97706" },
  celebration: { label: "Celebration", short: "CL", route: "/celebrations", color: "#db2777" },
  event: { label: "Event", short: "E", route: "/events", color: "#16a34a" },
};

/* ─────────────────────────────────────────────────────────────────────────────
   ODOMETER COMPONENTS
───────────────────────────────────────────────────────────────────────────── */

/**
 * Countdown odometer digit.
 * Reel always shows: [current (leaving)] / [incoming (arriving)] / [next-after]
 * On each tick: snap reel so "current" is in the window (translateY(0)),
 * then slide DOWN one cell to show "incoming" — exactly one step per tick.
 */
function OdometerDigit({ digit }) {
  const reelRef = useRef(null);
  const shownRef = useRef(digit); // what's currently visible in the window

  useEffect(() => {
    const reel = reelRef.current;
    if (!reel) return;

    const incoming = Number(digit);
    const current = Number(shownRef.current);
    if (incoming === current) return;

    const nextAfter = (incoming + 9) % 10; // one below incoming

    // Build reel: current (top) → incoming → nextAfter
    reel.innerHTML = '';
    [current, incoming, nextAfter].forEach(n => {
      const face = document.createElement('span');
      face.className = 'odo-strip__face';
      face.textContent = n;
      reel.appendChild(face);
    });

    // Snap: show current in window (top face = translateY(0))
    reel.style.transition = 'none';
    reel.style.transform = 'translateY(0)';

    // Double rAF → slide down one cell to reveal incoming
    const r1 = requestAnimationFrame(() => {
      const r2 = requestAnimationFrame(() => {
        reel.style.transition = 'transform 0.42s cubic-bezier(0.4, 0, 0.2, 1)';
        reel.style.transform = 'translateY(-22px)'; // one cell height
        shownRef.current = digit;
      });
      return () => cancelAnimationFrame(r2);
    });
    return () => cancelAnimationFrame(r1);
  }, [digit]);

  // Initial static render
  const curr = Number(digit);
  const next = (curr + 9) % 10;
  return (
    <span className="odo-digit">
      <span className="odo-strip" ref={reelRef} style={{ transform: 'translateY(-22px)' }}>
        <span className="odo-strip__face">{(curr + 1) % 10}</span>
        <span className="odo-strip__face">{curr}</span>
        <span className="odo-strip__face">{next}</span>
      </span>
    </span>
  );
}

/** Renders a two-digit odometer segment (e.g. "07") with a unit label. */
function OdometerSeg({ value, unit }) {
  const d0 = value[0] ?? "0";
  const d1 = value[1] ?? "0";
  return (
    <span className="today-chip__seg">
      <span className="today-chip__num odo-group">
        <OdometerDigit digit={d0} />
        <OdometerDigit digit={d1} />
      </span>
      <span className="today-chip__unit">{unit}</span>
    </span>
  );
}

function TopbarTitle() {
  const { admin } = useAuth();
  const { venues, isLoading } = useVenue();

  if (isLoading) return <h3 className="topbar-title">Admin</h3>;

  const ownVenue = venues.find((v) => v.id === admin?.venueId);
  const parts = [
    ownVenue?.name,
    admin?.department && admin.department.charAt(0).toUpperCase() + admin.department.slice(1),
    admin?.roleTitle,
  ].filter(Boolean);

  return <h3 className="topbar-title">{parts.length > 0 ? parts.join(" - ") : "Admin"}</h3>;
}

/* ─────────────────────────────────────────────────────────────────────────────
   TOPBAR COMPONENT
───────────────────────────────────────────────────────────────────────────── */
/**
 * VenueIndicator — shows branch context in the topbar for every role:
 *   - Super Admin: the interactive switcher, always scoped to exactly
 *     one branch (defaults to the first venue — no "all venues" choice)
 *   - Everyone else: a plain read-only label naming their own branch,
 *     since they're always pinned to it and can never switch — this is
 *     what surfaces "which branch am I working in" per the requirement
 *     that non-Super-Admin roles see their branch in the profile/topbar.
 */
function VenueIndicator() {
  const { isSuperAdmin, admin } = useAuth();
  const { venues, selectedVenueId, setSelectedVenueId, isLoading } = useVenue();

  if (isLoading) return null;

  if (isSuperAdmin) {
    if (venues.length === 0) {
      // No venues exist yet (fresh install, or all venues were somehow
      // removed) — show an explicit hint instead of a blank dropdown
      // button, which otherwise looks exactly like "the venue isn't
      // showing" even though nothing is actually broken.
      return (
        <span
          className="topbar-venue-label topbar-venue-label--empty"
          data-bs-toggle="tooltip"
          data-bs-placement="bottom"
          data-bs-title="No venues yet — add one from the Venues page"
          style={{
            padding: "6px 10px",
            borderRadius: 8,
            border: "1px dashed #ccc",
            fontSize: 13,
            marginRight: 8,
            background: "#fafafa",
            color: "#999",
            whiteSpace: "nowrap",
          }}
        >
          No venues yet
        </span>
      );
    }

    const mainBranch = venues.find((v) => v.isMainBranch);
    // Guard against selectedVenueId momentarily pointing at a venue that
    // no longer exists (e.g. right after a delete, before VenueContext's
    // own re-selection effect has run) — falling back to the first venue
    // here keeps the dropdown button showing a real name instead of
    // rendering blank.
    const resolvedValue = venues.some((v) => v.id === selectedVenueId) ? selectedVenueId : venues[0].id;

    return (
      <CustomDropdown
        className="topbar-venue-switcher"
        value={resolvedValue}
        onChange={(val) => { if (val) setSelectedVenueId(val); }}
        options={venues.map((v) => ({
          value: v.id,
          label: v.isMainBranch || !mainBranch || mainBranch.id === v.id ? v.name : `${v.name} (${mainBranch.name})`,
        }))}
        placeholder="Select venue"
      />
    );
  }

  const ownVenue = venues.find((v) => v.id === admin?.venueId);
  if (!ownVenue) return null;
  const mainBranch = venues.find((v) => v.isMainBranch);
  const showSuffix = mainBranch && !ownVenue.isMainBranch && mainBranch.id !== ownVenue.id;

  return (
    <span
      className="topbar-venue-label"
      data-bs-toggle="tooltip"
      data-bs-placement="bottom"
      data-bs-title="Your branch"
      style={{
        padding: "6px 10px",
        borderRadius: 8,
        border: "1px solid #ddd",
        fontSize: 13,
        marginRight: 8,
        background: "#fff",
        color: "#333",
        whiteSpace: "nowrap",
      }}
    >
      {ownVenue.name}
      {showSuffix && <span style={{ opacity: 0.45 }}> ({mainBranch.name})</span>}
    </span>
  );
}

const Topbar = ({ admin, adminData = {}, setAdminData, onMenu }) => {
  const { logout, isSuperAdmin } = useAuth();
  const { toast } = useToast();
  const orders = adminData.orders || EMPTY_ARR;
  const ingredients = adminData.ingredients || [];
  const navigate = useNavigate();

  /* ── UI state ── */
  const [scrolled, setScrolled] = useState(false);
  const notificationsPopup = usePopupAnimation();

  // Developer-support ticket updates (server/support). Loaded once, refreshed live on the "support:ticket"
  // socket event and every 60 s; a 403 (no Support permission) simply leaves the list empty.
  const [supportNotes, setSupportNotes] = useState({ unread: 0, rows: [] });
  const loadSupportNotes = useCallback(() => {
    api.get("/support/notifications").then((r) => setSupportNotes(r.data || { unread: 0, rows: [] })).catch(() => {});
  }, []);
  useEffect(() => {
    loadSupportNotes();
    const t = setInterval(loadSupportNotes, 60000);
    socket.on("support:ticket", loadSupportNotes);
    return () => { clearInterval(t); socket.off("support:ticket", loadSupportNotes); };
  }, [loadSupportNotes]);
  const unreadSupport = supportNotes.rows.filter((n) => !n.read);
  const openSupportNote = (n) => {
    notificationsPopup.close();
    api.post("/support/notifications/read", { ids: [n.id] }).catch(() => {});
    setSupportNotes((d) => ({ unread: Math.max(0, d.unread - 1), rows: d.rows.map((r) => (r.id === n.id ? { ...r, read: true } : r)) }));
    navigate(n.ticketId ? `/support/${n.ticketId}` : "/support");
  };
  // Trial-dish workflow notifications (assignment, review requests, decisions) — same refresh pattern as support.
  const [trialNotes, setTrialNotes] = useState({ unread: 0, rows: [] });
  const loadTrialNotes = useCallback(() => {
    api.get("/trial-dishes/notifications").then((r) => setTrialNotes(r.data || { unread: 0, rows: [] })).catch(() => {});
  }, []);
  useEffect(() => {
    loadTrialNotes();
    const t = setInterval(loadTrialNotes, 60000);
    const onChange = (e) => { if (e && e.resource === "trialDishNotifications") loadTrialNotes(); };
    socket.on("data-change", onChange);
    return () => { clearInterval(t); socket.off("data-change", onChange); };
  }, [loadTrialNotes]);
  const unreadTrial = trialNotes.rows.filter((n) => !n.read);
  const openTrialNote = (n) => {
    notificationsPopup.close();
    api.post("/trial-dishes/notifications/read", { ids: [n.id] }).catch(() => {});
    setTrialNotes((d) => ({ unread: Math.max(0, d.unread - 1), rows: d.rows.map((r) => (r.id === n.id ? { ...r, read: true } : r)) }));
    navigate(n.trialId ? `/trial-dishes/${n.trialId}` : "/trial-dishes");
  };
  const profilePopup = usePopupAnimation();
  const phonePopup = usePopupAnimation();
  const [, setShowChat] = useState(false);
  // Tracks a failed <img> load for admin.photo so a broken/stale photo
  // URL falls back to the initials avatar instead of rendering a
  // broken-image icon. Reset whenever the photo URL itself changes.
  const [profilePhotoFailed, setProfilePhotoFailed] = useState(false);
  useEffect(() => { setProfilePhotoFailed(false); }, [admin?.photo]);
  const [readOrderIds, setReadOrderIds] = useState([]);

  /* ── Bell state ── */
  const [activeBells, setActiveBells] = useState({});

  /* ── Tooltip state — id of hovered chip + anchor rect ── */
  const [tooltipState, setTooltipState] = useState(null); // { chip, meta, ms, rect }

  /* ── Phone / scheduling data — read from adminData ── */
  const [countdown, setCountdown] = useState({});   // id → ms remaining

  /* ── Refs ── */
  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const phoneRef = useRef(null);
  const chatRef = useRef(null);
  const bellAudioRef = useRef(new Audio(bellSound));
  const bellLoopRef = useRef(null);

  /* ─────────────────────────────────────
     Sticky shadow on scroll
  ───────────────────────────────────── */
  useEffect(() => {
    const container = document.querySelector(".main-content");
    if (!container) return;
    const onScroll = () => setScrolled(container.scrollTop > 0);
    container.addEventListener("scroll", onScroll);
    return () => container.removeEventListener("scroll", onScroll);
  }, []);

  /* ─────────────────────────────────────
     Click-outside to close dropdowns
  ───────────────────────────────────── */
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) notificationsPopup.close();
      if (profileRef.current && !profileRef.current.contains(e.target)) profilePopup.close();
      if (phoneRef.current && !phoneRef.current.contains(e.target)) phonePopup.close();
      if (chatRef.current && !chatRef.current.contains(e.target)) setShowChat(false);
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [notificationsPopup, profilePopup, phonePopup]);

  /* ─────────────────────────────────────
     Sync readOrderIds when orders change
  ───────────────────────────────────── */
  useEffect(() => {
    setReadOrderIds(prev =>
      prev.filter(id =>
        orders.some(o => o.id === id && o.status?.toLowerCase() !== "completed")
      )
    );
  }, [orders]);

  /* ─────────────────────────────────────
     Bell audio helpers
  ───────────────────────────────────── */
  const startBellAudio = useCallback(() => {
    const audio = bellAudioRef.current;
    if (!audio || bellLoopRef.current) return;
    const loop = () => { audio.currentTime = 0; audio.play().catch(() => { }); };
    audio.addEventListener("ended", loop);
    bellLoopRef.current = loop;
    audio.currentTime = 0;
    audio.play().catch(() => { });
  }, []);

  const stopBellAudio = useCallback(() => {
    const audio = bellAudioRef.current;
    if (!audio) return;
    if (bellLoopRef.current) {
      audio.removeEventListener("ended", bellLoopRef.current);
      bellLoopRef.current = null;
    }
    audio.pause();
    audio.currentTime = 0;
  }, []);

  /* ─────────────────────────────────────
     Socket listeners — bell events
  ───────────────────────────────────── */
  useEffect(() => {
    const handleSync = (bells) => {
      setActiveBells(bells || {});
      if (Object.keys(bells || {}).length > 0) startBellAudio();
    };
    const handleBellRing = ({ tableNo }) => {
      setActiveBells(prev => ({ ...prev, [tableNo]: true }));
      startBellAudio();
    };
    const handleBellOff = ({ tableNo }) => {
      setActiveBells(prev => {
        const next = { ...prev };
        delete next[tableNo];
        if (Object.keys(next).length === 0) stopBellAudio();
        return next;
      });
    };

    socket.on("bell-sync", handleSync);
    socket.on("bell-ring", handleBellRing);
    socket.on("bell-off", handleBellOff);
    return () => {
      socket.off("bell-sync", handleSync);
      socket.off("bell-ring", handleBellRing);
      socket.off("bell-off", handleBellOff);
    };
  }, [startBellAudio, stopBellAudio]);

  /* ─────────────────────────────────────
     Admin dismisses bell
  ───────────────────────────────────── */
  const handleDismissBell = (tableNo) => {
    socket.emit("bell-off", { tableNo });
    setActiveBells(prev => {
      const next = { ...prev };
      delete next[tableNo];
      if (Object.keys(next).length === 0) stopBellAudio();
      return next;
    });
  };

  /* ─────────────────────────────────────
      Scheduling data — derived from adminData (no separate fetch)
  ───────────────────────────────────── */
  const reservations = adminData.reservations || [];
  const prebookings = adminData.preBookings || [];
  const caterings = adminData.cateringOrders || [];
  const celebrations = adminData.celebrations || [];
  const events = adminData.events || [];
  // Collect call logs from every booking — each item stores callHistory as [isoTimestamp, ...]
  const callHistory = useMemo(() => {
    const logs = [];

    const collect = (items, type, apiKey) => {
      (items || []).forEach(item => {
        const timestamps = item.callHistory || [];
        const name = item.name || item.customerName || item.title || "—";
        const phone = item.mobile || item.phone || item.contactPhone || "—";
        timestamps.forEach(ts => {
          logs.push({
            // stable key: type + item.id + timestamp
            id: `${type}_${item.id}_${ts}`,
            type,
            apiKey,                // e.g. "reservations"
            referenceId: item.id,
            name,
            phone,
            calledAt: ts,
          });
        });
      });
    };

    collect(adminData.reservations, "reservation", "reservations");
    collect(adminData.preBookings, "prebooking", "preBookings");
    collect(adminData.cateringOrders, "catering", "cateringOrders");
    collect(adminData.celebrations, "celebration", "celebrations");
    collect(adminData.events, "event", "events");

    return logs.sort((a, b) => new Date(b.calledAt) - new Date(a.calledAt));
  }, [
    adminData.reservations, adminData.preBookings,
    adminData.cateringOrders, adminData.celebrations, adminData.events
  ]);

  // Stable todayChips — only recomputes when the underlying data arrays change
  const todayChips = useMemo(() => {
    const chips = [];
    reservations.filter(r => isToday(r.date) && r.status !== "cancelled").forEach(r => {
      chips.push({ id: r.id, type: "reservation", label: r.name, dateStr: r.date, time: r.time, data: r });
    });
    prebookings.filter(p => isToday(p.date) && p.status !== "cancelled" && p.status !== "completed").forEach(p => {
      chips.push({ id: p.id, type: "prebooking", label: p.name || p.customerName, dateStr: p.date, time: p.time, data: p });
    });
    caterings.filter(c => isToday(c.date || c.eventDate) && c.status !== "cancelled").forEach(c => {
      chips.push({ id: c.id, type: "catering", label: c.name || c.customerName, dateStr: c.date || c.eventDate, time: c.time, data: c });
    });
    celebrations.filter(cl => isToday(cl.date) && cl.status !== "cancelled").forEach(cl => {
      chips.push({ id: cl.id, type: "celebration", label: cl.name || cl.customerName, dateStr: cl.date, time: cl.time, data: cl });
    });
    events.filter(e => isToday(e.date) && e.status !== "cancelled").forEach(e => {
      chips.push({ id: e.id, type: "event", label: e.title, dateStr: e.date, time: e.time, data: e });
    });
    return chips;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminData.reservations, adminData.preBookings, adminData.cateringOrders, adminData.celebrations, adminData.events]);

  /* ─────────────────────────────────────
     Countdown ticker (every second)
  ───────────────────────────────────── */
  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      const next = {};
      todayChips.forEach(chip => {
        const dt = toDateTime(chip.dateStr, chip.time);
        next[chip.id] = dt ? dt.getTime() - now : 0;
      });
      setCountdown(next);
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [todayChips]);

  /* ─────────────────────────────────────
      Mark a call done — append timestamp to the booking's callHistory
  ───────────────────────────────────── */
  // Map chip.type → adminData key + api endpoint
  const TYPE_TO_RESOURCE = {
    reservation: { stateKey: "reservations", endpoint: "reservations" },
    prebooking: { stateKey: "preBookings", endpoint: "preBookings" },
    catering: { stateKey: "cateringOrders", endpoint: "cateringOrders" },
    celebration: { stateKey: "celebrations", endpoint: "celebrations" },
    event: { stateKey: "events", endpoint: "events" },
  };

  const handleCallDone = async (chip) => {
    const resource = TYPE_TO_RESOURCE[chip.type];
    if (!resource) return;

    const { stateKey, endpoint } = resource;
    const booking = (adminData[stateKey] || []).find(i => i.id === chip.id);
    if (!booking) return;

    const timestamp = new Date().toISOString();
    const updated = { ...booking, callHistory: [...(booking.callHistory || []), timestamp] };

    try {
      const res = await api.put(`/${endpoint}/${chip.id}`, updated);
      const saved = res.data || updated;
      setAdminData(prev => ({
        ...prev,
        [stateKey]: (prev[stateKey] || []).map(i => i.id === chip.id ? saved : i),
      }));
    } catch (err) {
      console.error("Failed to log call:", err);
    }
  };

  /* ─────────────────────────────────────
     Notification counts
  ───────────────────────────────────── */
  const unreadOrders = orders
    .filter(o => o.status && o.status.toLowerCase() !== "completed" && !readOrderIds.includes(o.id))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const unreadLowStock = ingredients.filter(ing => {
    const max = Number(ing.stockMax || 0);
    const remaining = Number(ing.stockRemaining || 0);
    return max > 0 && (remaining / max) * 100 < 30;
  });

  const getDaysRemaining = (expiryDate) => {
    if (!expiryDate) return null;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const expiry = new Date(expiryDate); expiry.setHours(0, 0, 0, 0);
    return Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
  };

  const expiryNotifications = ingredients.map(ing => {
    const daysLeft = getDaysRemaining(ing.expiryDate);
    if (daysLeft !== null && daysLeft <= 15 && daysLeft >= 0)
      return { id: ing.id, name: ing.name, daysLeft };
    return null;
  }).filter(Boolean);

  const notificationCount = unreadOrders.length + (unreadLowStock.length > 0 ? 1 : 0) + expiryNotifications.length + unreadSupport.length + unreadTrial.length;
  const displayCount = notificationCount > 9 ? "9+" : notificationCount;
  const bellTableList = Object.keys(activeBells);

  /* ─────────────────────────────────────
     Phone dropdown: upcoming items grouped by type
  ───────────────────────────────────── */
  const upcomingItems = useMemo(() => {
    const items = [];
    const addUpcoming = (list, type) => {
      list
        .filter(i => isFuture(i.date || i.eventDate) && i.status !== "cancelled" && i.status !== "completed")
        .sort((a, b) => new Date(a.date || a.eventDate) - new Date(b.date || b.eventDate))
        .slice(0, 5)
        .forEach(i => items.push({ ...i, _type: type, _date: i.date || i.eventDate }));
    };
    addUpcoming(reservations, "reservation");
    addUpcoming(prebookings, "prebooking");
    addUpcoming(caterings, "catering");
    addUpcoming(celebrations, "celebration");
    addUpcoming(events.filter(e => e.eventType !== "dining"), "event");
    items.sort((a, b) => new Date(a._date || a.date) - new Date(b._date || b.date));
    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminData.reservations, adminData.preBookings, adminData.cateringOrders, adminData.celebrations, adminData.events]);

  /* ─────────────────────────────────────
     Phone badge count = today chips
  ───────────────────────────────────── */
  const phoneBadgeCount = todayChips.length;

  return (
    <header className={`topbar ${scrolled ? "topbar-scrolled" : ""}`}>
      {/* ── LEFT ── */}
      <div className="topbar-left">
        {onMenu && (
          <button type="button" className="topbar-menu-btn" onClick={onMenu} aria-label="Open menu">
            <span /><span /><span />
          </button>
        )}
        <TopbarTitle />
      </div>

      {/* ── CENTER: TODAY COUNTDOWN CHIPS ── */}
      <div className="topbar-center">
        {/* ── BELL CALL BUTTONS ── */}
        {bellTableList.map(tableNo => (
          <button
            key={tableNo}
            type="button"
            className="bell-call-btn blinking"
            onClick={(e) => { e.stopPropagation(); handleDismissBell(tableNo); }}
            data-bs-toggle="tooltip"
            data-bs-placement="bottom"
            data-bs-title={`Table ${tableNo} is calling. Click to dismiss.`}
          >
            Table {tableNo}
          </button>
        ))}

        {[...todayChips].sort((a, b) => {
          const msA = countdown[a.id] ?? 0;
          const msB = countdown[b.id] ?? 0;
          if (msA <= 0 && msB <= 0) return msA - msB;
          if (msA <= 0) return -1;
          if (msB <= 0) return 1;
          return msA - msB;
        }).map(chip => {
          const meta = TYPE_META[chip.type] || {};
          const ms = countdown[chip.id] ?? 0;
          const isPast = ms <= 0;
          const isUrgent = isPast || ms <= 30 * 60 * 1000;
          const totalSec = Math.max(0, Math.floor(ms / 1000));
          const hh = String(Math.floor(totalSec / 3600)).padStart(2, "0");
          const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
          const ss = String(totalSec % 60).padStart(2, "0");
          const d = chip.data || {};
          const phone = d.mobile || d.phone || d.contactPhone || d.contactMobile || null;
          const guests = d.pax || d.guests || d.guestCount || d.numberOfGuests || null;
          const status = d.status || null;
          const note = d.notes || d.note || d.specialRequests || d.specialRequest || null;
          const venue = d.venue || d.venueName || (d.tableNumber ? `Table ${d.tableNumber}` : null);
          const occasion = d.occasion || d.eventType || d.celebrationType || null;
          return (
            <div
              key={chip.id}
              className="today-chip-wrapper"
              onMouseEnter={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setTooltipState({ chip, meta, ms, isPast, hh, mm, phone, guests, status, note, venue, occasion, rect });
              }}
              onMouseLeave={() => setTooltipState(null)}
            >
              <button
                type="button"
                className={`today-chip ${isPast ? "today-chip--past" : ""} ${isUrgent ? "today-chip--urgent" : ""}`}
                style={{ "--chip-color": meta.color }}
                onClick={(e) => { e.stopPropagation(); navigate(meta.route || "/"); }}
              >
                <span className="today-chip__header">
                  {chip.label}
                </span>
                <span className="today-chip__countdown">
                  {isPast ? (
                    <span className="today-chip__now">Now!</span>
                  ) : (
                    <span className="today-chip__timer">
                      <OdometerSeg value={hh} unit="h" />
                      <span className="today-chip__sep">:</span>
                      <OdometerSeg value={mm} unit="m" />
                      <span className="today-chip__sep">:</span>
                      <OdometerSeg value={ss} unit="s" />
                    </span>
                  )}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* ── RIGHT ── */}
      <div className="topbar-right">
        {/* ── VENUE SWITCHER (Super Admin only) ── */}
        <VenueIndicator />

        {/* ── PHONE ICON ── */}
        <div className="topbar-icon-wrapper" ref={phoneRef}>
          <button
            type="button"
            className="notification-icon-btn"
            onClick={(e) => {
              e.stopPropagation();
              phonePopup.toggle();
              notificationsPopup.close();
              profilePopup.close();
            }}
            aria-label="Calls & Reminders"
          >
            <img src={phone} alt="Phone" />
            {phoneBadgeCount > 0 && (
              <span className="notification-badge">
                {phoneBadgeCount > 9 ? "9+" : phoneBadgeCount}
              </span>
            )}
          </button>

          {phonePopup.shouldRender && (
            <div className={`dropdown phone-dropdown ${phonePopup.animClass}`} onClick={(e) => e.stopPropagation()}>
              <h4 className="dropdown-title"> Calls & Reminders</h4>

              {/* ── TODAY'S CALLS ── */}
              {todayChips.length > 0 && (
                <section className="phone-section">
                  <p className="phone-section-title">Today's Reminders</p>
                  <ul className="phone-list">
                    {todayChips.map(chip => {
                      const meta = TYPE_META[chip.type] || {};
                      const ms = countdown[chip.id] ?? 0;
                      const isPast = ms <= 0;
                      const phone = chip.data?.mobile || chip.data?.phone || chip.data?.contactPhone || "—";
                      return (
                        <li key={chip.id} className="phone-list__item">
                          <div className="phone-list__top">
                            <span
                              className="phone-list__badge"
                              style={{ background: meta.color }}
                            >
                              {meta.label}
                            </span>
                            <span className={`phone-list__timer ${isPast ? "phone-list__timer--now" : ""}`}>
                              {isPast ? "🔴 Now!" : `⏱ ${formatCountdown(ms)}`}
                            </span>
                          </div>
                          <p className="phone-list__name">{chip.label}</p>
                          <p className="phone-list__phone"> {phone} &nbsp;·&nbsp; {formatTime(chip.time)}</p>
                          <div className="phone-list__actions">
                            <button
                              type="button"
                              className="modal-confirm-btn"
                              onClick={(e) => { e.stopPropagation(); handleCallDone(chip); navigate(meta.route); phonePopup.close(); }}
                            >
                              <span className="shadow"></span>
                              <span className="edge"></span>
                              <span className="front">Mark Called</span>
                            </button>
                            <button
                              type="button"
                              className="modal-save-btn"
                              onClick={(e) => { e.stopPropagation(); navigate(meta.route); phonePopup.close(); }}
                            >
                              <span className="shadow"></span>
                              <span className="edge"></span>
                              <span className="front">View</span>
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              {/* ── UPCOMING ── */}
              <section className="phone-section">
                <p className="phone-section-title">Upcoming</p>
                {upcomingItems.length === 0 ? (
                  <p className="phone-empty">No upcoming bookings</p>
                ) : (
                  <ul className="phone-list phone-list--compact">
                    {upcomingItems.slice(0, 6).map(item => {
                      const meta = TYPE_META[item._type] || {};
                      const phone = item.mobile || item.phone || item.contactPhone || "—";
                      const name = item.name || item.customerName || item.title || "—";
                      return (
                        <li
                          key={`${item._type}-${item.id}`}
                          className="phone-list__item phone-list__item--compact"
                          onClick={(e) => { e.stopPropagation(); navigate(meta.route); phonePopup.close(); }}
                        >
                          <div className="phone-list__compact-info">
                            <strong>{name}</strong>
                            <span>{formatDate(item._date || item.date)} {item.time ? `· ${formatTime(item.time)}` : ""}</span>
                          </div>
                          <span className="phone-list__phone-sm"> {phone}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {/* ── CALL HISTORY ── */}
              <section className="phone-section">
                <p className="phone-section-title">Call History</p>
                {callHistory.length === 0 ? (
                  <p className="phone-empty">No calls logged yet</p>
                ) : (
                  <ul className="phone-list phone-list--compact">
                    {callHistory.slice(0, 5).map(log => {
                      const meta = TYPE_META[log.type] || {};
                      return (
                        <li key={log.id} className="phone-list__item phone-list__item--compact phone-list__item--log">
                          <div className="phone-list__compact-info">
                            <strong>{log.name}</strong>
                            <span>{meta.label || log.type} ·  {log.phone}</span>
                          </div>
                          <span className="phone-list__phone-sm phone-list__phone-sm--time">
                            {sharedFmtDate(log.calledAt)}, {(() => { const d = new Date(log.calledAt); return sharedFmtTime(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`); })()}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          )}
        </div>

        {/* ── CHAT ── */}
        <div className="topbar-icon-wrapper" ref={chatRef}>
          <button
            type="button"
            className="notification-icon-btn"
            onClick={(e) => {
              e.stopPropagation();
              setShowChat(false);
              notificationsPopup.close();
              profilePopup.close();
              phonePopup.close();
              navigate("/staff-chat");
            }}
            aria-label="Chat"
          >
            <img src={chat} alt="" />
          </button>
        </div>

        {/* ── NOTIFICATIONS ── */}
        <div className="topbar-icon-wrapper" ref={notifRef}>
          <button
            type="button"
            className="notification-icon-btn"
            onClick={(e) => {
              e.stopPropagation();
              notificationsPopup.toggle();
              profilePopup.close();
              phonePopup.close();
            }}
            aria-label="Notifications"
          >
            <img src={notification} alt="" />
            {notificationCount > 0 && (
              <span className="notification-badge">{displayCount}</span>
            )}
          </button>

          {notificationsPopup.shouldRender && (
            <div className={`dropdown notification-dropdown ${notificationsPopup.animClass}`} onClick={(e) => e.stopPropagation()}>
              <h4 className="dropdown-title">Notifications</h4>
              <ul className="notification-list">
                {unreadOrders.map(order => (
                  <li key={order.id} onClick={(e) => {
                    e.stopPropagation();
                    setReadOrderIds(prev => [...prev, order.id]);
                    notificationsPopup.close();
                    navigate("/orders", { state: { scrollToOrderId: order.id } });
                  }}>
                    <strong>New Order</strong>
                    <span>#{order.id} placed</span>
                  </li>
                ))}
                {unreadSupport.map((n) => (
                  <li key={n.id} onClick={(e) => { e.stopPropagation(); openSupportNote(n); }}>
                    <strong>Support {n.ticketId ? `· ${n.ticketId}` : ""}</strong>
                    <span>{n.message}</span>
                  </li>
                ))}
                {unreadTrial.map((n) => (
                  <li key={n.id} onClick={(e) => { e.stopPropagation(); openTrialNote(n); }}>
                    <strong>Trial Dish {n.trialRef ? `· ${n.trialRef}` : ""}</strong>
                    <span>{n.message}</span>
                  </li>
                ))}
                {unreadLowStock.length > 0 && (
                  <li onClick={(e) => { e.stopPropagation(); notificationsPopup.close(); navigate("/stocks"); }}>
                    <strong>Low Stock</strong>
                    <span>{unreadLowStock.length} ingredients below limit</span>
                  </li>
                )}
                {expiryNotifications.map(ing => (
                  <li key={ing.id} onClick={(e) => { e.stopPropagation(); notificationsPopup.close(); navigate("/stocks"); }}>
                    <strong>Expiry Alert</strong>
                    <span>{ing.name} expires in {ing.daysLeft} day{ing.daysLeft === 1 ? "" : "s"}</span>
                  </li>
                ))}
                {unreadOrders.length === 0 && unreadLowStock.length === 0 && expiryNotifications.length === 0 && unreadSupport.length === 0 && unreadTrial.length === 0 && (
                  <li><span>No new notifications</span></li>
                )}
              </ul>
              <button className="modal-save-btn" style={{ width: "100%", marginTop: "10px" }} type="button" onClick={(e) => { e.stopPropagation(); notificationsPopup.close(); navigate("/orders"); }}>
                <span className="shadow"></span>
                <span className="edge"></span>
                <span className="front">View all notifications</span>
              </button>
            </div>
          )}
        </div>

        {/* ── PROFILE ── */}
        <div className="topbar-icon-wrapper" ref={profileRef}>
          <button
            type="button"
            className="profile-btn"
            onClick={(e) => {
              e.stopPropagation();
              profilePopup.toggle();
              notificationsPopup.close();
              phonePopup.close();
            }}
          >
            <div
              className="profile-avatar"
              style={{ background: admin?.photo && !profilePhotoFailed ? "#fff" : getAvatarColor(admin?.name) }}
            >
              {admin?.photo && !profilePhotoFailed ? (
                <img src={admin.photo} alt="" onError={() => setProfilePhotoFailed(true)} />
              ) : (
                <span className="profile-avatar-initial">{admin?.name?.charAt(0)?.toUpperCase() || "S"}</span>
              )}
            </div>
            <span className="profile-name">{admin?.name || "Admin"}</span>
          </button>

          {profilePopup.shouldRender && (
            <div className={`dropdown profile-dropdown ${profilePopup.animClass}`} onClick={(e) => e.stopPropagation()}>
              <div className="profile-info">
                <div
                  className="profile-avatar large"
                  style={{ background: admin?.photo && !profilePhotoFailed ? "#fff" : getAvatarColor(admin?.name) }}
                >
                  {admin?.photo && !profilePhotoFailed ? (
                    <img src={admin.photo} alt="" onError={() => setProfilePhotoFailed(true)} />
                  ) : (
                    <span className="profile-avatar-initial">{admin?.name?.charAt(0)?.toUpperCase() || "S"}</span>
                  )}
                </div>
                <div>
                  <p className="profile-fullname">{admin?.name || "Admin"}</p>
                  <p className="profile-role">{admin ? `${admin.roleTitle} · ${admin.roleGroup}` : "Administrator"}</p>
                </div>
              </div>
              <div className="dropdown-divider" />
              <button
                type="button"
                style={{ width: "100%", marginBottom: "8px" }}
                className="modal-cancel-btn"
                onClick={(e) => { e.stopPropagation(); profilePopup.close(); navigate("/profile"); }}
              >
                <span className="shadow"></span>
                <span className="edge"></span>
                <span className="front">My Profile</span>
              </button>
              <button
                type="button"
                style={{ width: "100%", marginBottom: "8px" }}
                className="modal-cancel-btn"
                onClick={(e) => { e.stopPropagation(); profilePopup.close(); navigate("/todo"); }}
              >
                <span className="shadow"></span>
                <span className="edge"></span>
                <span className="front">To-Do List</span>
              </button>
              {isSuperAdmin && (
                <button
                  type="button"
                  style={{ width: "100%", marginBottom: "8px" }}
                  className="modal-cancel-btn"
                  onClick={(e) => { e.stopPropagation(); profilePopup.close(); navigate("/documents"); }}
                >
                  <span className="shadow"></span>
                  <span className="edge"></span>
                  <span className="front">Documents</span>
                </button>
              )}
              <button
                type="button"
                style={{ width: "100%" }}
                className="modal-danger-btn"
                onClick={async (e) => {
                  e.stopPropagation();
                  profilePopup.close();
                  toast.confirm(
                    "You'll need to sign in again to use the dashboard.",
                    async () => {
                      await logout();
                      navigate("/login", { replace: true });
                    },
                    null,
                    { title: "Log out?", confirmLabel: "Yes, log out", cancelLabel: "Stay signed in" }
                  );
                }}
              >
                <span className="shadow"></span>
                <span className="edge"></span>
                <span className="front">Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── CHIP TOOLTIP PORTAL — renders outside topbar to escape overflow clipping ── */}
      {tooltipState && createPortal(
        (() => {
          const { chip: tc, meta: tm, isPast: tip, hh: thh, mm: tmm,
            phone: tphone, guests: tguests, status: tstatus,
            note: tnote, venue: tvenue, occasion: tocc, rect } = tooltipState;
          const left = rect.left + rect.width / 2;
          const top = rect.bottom + 10;
          return (
            <div
              className="chip-tooltip chip-tooltip--portal"
              style={{
                "--chip-color": tm.color,
                position: "fixed",
                left: `${left}px`,
                top: `${top}px`,
                transform: "translateX(-50%)",
                opacity: 1,
                pointerEvents: "none",
              }}
            >
              <div className="chip-tooltip__header">
                <span className="chip-tooltip__type-badge" style={{ background: tm.color }}>
                  {tm.label}
                </span>
                {tstatus && (
                  <span className={`chip-tooltip__status chip-tooltip__status--${tstatus}`}>
                    {tstatus}
                  </span>
                )}
              </div>
              <p className="chip-tooltip__name">{tc.label}</p>
              <div className="chip-tooltip__rows">
                <div className="chip-tooltip__row">
                  <span>{formatTime(tc.time)}{tip ? " · Now!" : ` · in ${thh}h ${tmm}m`}</span>
                </div>
                {tphone && (
                  <div className="chip-tooltip__row">
                    <span>{tphone}</span>
                  </div>
                )}
                {tguests && (
                  <div className="chip-tooltip__row">
                    <span>{tguests} guest{tguests > 1 ? "s" : ""}</span>
                  </div>
                )}
                {tocc && (
                  <div className="chip-tooltip__row">
                    <span>{tocc}</span>
                  </div>
                )}
                {tvenue && (
                  <div className="chip-tooltip__row">
                    <span>{tvenue}</span>
                  </div>
                )}
                {tnote && (
                  <div className="chip-tooltip__row chip-tooltip__row--note">
                    <span>{tnote}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })(),
        document.body
      )}
    </header>
  );
};

export default Topbar;