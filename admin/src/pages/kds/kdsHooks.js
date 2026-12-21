/**
 * kdsHooks.js — Dishky Admin Panel · Kitchen Display System (KDS)
 * React hooks used by KitchenDisplay: a shared clock, the synced settings, the dish-status actions
 * (optimistic + undo + conflict handling), the new-order chime and the screen wake lock.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import api from "../../api";
import socket from "../../socket";
import { DEFAULT_SETTINGS, PREV, ST, applyChangesLocally, applyFlagLocally, mergeSettings } from "./kdsModel";

/* ── One shared 1-second clock ─────────────────────────────────────────
   The old Orders page ran a setInterval PER DISH ROW. Here every timer label subscribes to a single
   interval (started with the first subscriber, stopped with the last), and only the labels re-render. */
let listeners = new Set();
let tickId = null;
let tickValue = Math.floor(Date.now() / 1000) * 1000;
const subscribeTick = (cb) => {
  listeners.add(cb);
  if (!tickId) tickId = setInterval(() => { tickValue = Math.floor(Date.now() / 1000) * 1000; listeners.forEach((l) => l()); }, 1000);
  return () => { listeners.delete(cb); if (!listeners.size && tickId) { clearInterval(tickId); tickId = null; } };
};
export const useTick = () => useSyncExternalStore(subscribeTick, () => tickValue, () => tickValue);

/** Coarse clock for things that re-sort or re-group (urgency order) — every few seconds is plenty. */
export function useSlowNow(ms = 5000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    const onVis = () => { if (!document.hidden) setNow(Date.now()); };
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", onVis); };
  }, [ms]);
  return now;
}

/* ── Per-device preferences (which station this screen shows, theme, text size) ── */
export function useLocalPref(key, initial) {
  const [value, setValue] = useState(() => {
    try { const raw = localStorage.getItem(key); return raw == null ? initial : JSON.parse(raw); } catch { return initial; }
  });
  const set = useCallback((v) => {
    setValue((prev) => {
      const next = typeof v === "function" ? v(prev) : v;
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage full / blocked — the preference just isn't remembered */ }
      return next;
    });
  }, [key]);
  return [value, set];
}

/* ── Settings (shared by every screen of the venue; saved on the server) ── */
export function useKdsSettings() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.get("/kdsSettings").then((r) => { if (!cancelled) { setSettings(mergeSettings(r.data)); setLoaded(true); } })
      .catch(() => { if (!cancelled) setLoaded(true); }); // no access / offline → sensible defaults, screen still works
    const onChange = (evt) => { if (evt?.resource === "kdsSettings" && evt.payload) setSettings(mergeSettings(evt.payload)); };
    socket.on("data-change", onChange);
    return () => { cancelled = true; socket.off("data-change", onChange); };
  }, []);

  const save = useCallback(async (patch) => {
    const next = mergeSettings({ ...settings, ...patch });
    setSettings(next);
    const r = await api.patch("/kdsSettings", patch);
    setSettings(mergeSettings(r.data));
  }, [settings]);

  return { settings, loaded, save };
}

/* ── Dish status actions ─────────────────────────────────────────────── */
export function useKdsActions({ setAdminData, canWrite }) {
  const [undo, setUndo] = useState(null);   // { label, to, changes } — the last action, undoable for a few seconds
  const [notice, setNotice] = useState(""); // short message (conflicts, errors)
  const undoTimer = useRef(null);
  const noticeTimer = useRef(null);

  const say = useCallback((msg) => {
    setNotice(msg);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 6000);
  }, []);
  useEffect(() => () => { clearTimeout(undoTimer.current); clearTimeout(noticeTimer.current); }, []);

  const replaceOrders = useCallback((docs) => {
    if (!docs?.length) return;
    const byId = new Map(docs.map((d) => [String(d.id), d]));
    setAdminData((prev) => ({ ...prev, orders: (prev.orders || []).map((o) => byId.get(String(o.id)) || o) }));
  }, [setAdminData]);

  const refetch = useCallback(async (ids) => {
    const docs = (await Promise.all([...new Set(ids)].map((id) => api.get(`/orders/${id}`).then((r) => r.data).catch(() => null)))).filter(Boolean);
    replaceOrders(docs);
  }, [replaceOrders]);

  /** Move dishes to a new status. Atomic per dish on the server; instant on screen; undoable for 8 seconds. */
  const run = useCallback(async (changes, to, label, isUndo = false) => {
    if (!canWrite || !changes.length) return false;
    setAdminData((prev) => ({ ...prev, orders: applyChangesLocally(prev.orders, changes, to) }));
    try {
      const { data } = await api.post("/orders/items/status", {
        to, changes: changes.map(({ orderId, itemIndex, from, targetMin }) => ({ orderId, itemIndex, from, targetMin })),
      });
      replaceOrders(data.orders);
      if (data.conflicts?.length) {
        say("Someone already updated some dishes on another screen — refreshed.");
        await refetch(data.conflicts.map((c) => c.orderId));
      }
      if (!isUndo && label && data.applied?.length) {
        clearTimeout(undoTimer.current);
        setUndo({ label, to, changes: changes.filter((c) => data.applied.some((a) => a.orderId === c.orderId && a.itemIndex === c.itemIndex)) });
        undoTimer.current = setTimeout(() => setUndo(null), 8000);
      }
      return true;
    } catch (err) {
      say("Couldn’t save — check the connection. Showing the latest saved state.");
      await refetch(changes.map((c) => c.orderId));
      return false;
    }
  }, [canWrite, setAdminData, replaceOrders, refetch, say]);

  const undoLast = useCallback(() => {
    if (!undo) return;
    const back = PREV[undo.to];
    const u = undo;
    clearTimeout(undoTimer.current);
    setUndo(null);
    if (back) run(u.changes.map((c) => ({ ...c, from: u.to })), back, "", true);
  }, [undo, run]);

  /** Tell the floor about a problem with dishes (or clear it): flag = { type: "cant_make" | "remake", reason } | null */
  const flag = useCallback(async (lines, flagValue) => {
    if (!canWrite || !lines.length) return false;
    const targets = lines.map((l) => ({ orderId: l.orderId, itemIndex: l.idx }));
    setAdminData((prev) => ({ ...prev, orders: applyFlagLocally(prev.orders, targets, flagValue) }));
    try {
      const { data } = await api.post("/orders/items/flag", { flag: flagValue, targets });
      replaceOrders(data.orders);
      return true;
    } catch {
      say("Couldn’t save the note — check the connection.");
      await refetch(targets.map((t) => t.orderId));
      return false;
    }
  }, [canWrite, setAdminData, replaceOrders, refetch, say]);

  /** A ready dish goes back to the kitchen (cold / wrong / missing): Ready → Cooking, plus a "remake" note the chef sees. */
  const sendBack = useCallback(async (lines, reason) => {
    const changes = lines.map((l) => ({ orderId: l.orderId, itemIndex: l.idx, from: ST.READY, targetMin: l.targetMin }));
    const ok = await run(changes, ST.COOKING, "", true);
    if (ok) {
      await flag(lines, { type: "remake", reason });
      say(`Sent back to the kitchen${reason ? ` — ${reason}` : ""}.`);
    }
  }, [run, flag, say]);

  const setRush = useCallback(async (order, rush) => {
    if (!canWrite) return;
    setAdminData((prev) => ({ ...prev, orders: prev.orders.map((o) => (o.id === order.id ? { ...o, priority: rush } : o)) }));
    try { await api.patch(`/orders/${order.id}`, { priority: rush }); }
    catch { say("Couldn’t change rush."); refetch([order.id]); }
  }, [canWrite, setAdminData, say, refetch]);

  return { run, undo, undoLast, notice, say, flag, sendBack, setRush, dismissNotice: () => setNotice("") };
}

/* ── Sound ─────────────────────────────────────────────────────────── */
let audioCtx = null;
export function primeAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audioCtx = audioCtx || new AC();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return true;
  } catch { return false; }
}
export function beep(kind = "new") {
  if (!audioCtx) return;
  const notes = kind === "late" ? [440, 330] : [880, 1175];
  notes.forEach((f, i) => {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = "sine"; o.frequency.value = f;
    const t = audioCtx.currentTime + i * 0.18;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t + 0.18);
  });
}

/** New orders: a banner + highlight (seen even in a noisy kitchen) and, if sound is on, a chime. Late dishes chime once.
 *  Never fires for orders that were already there when the screen opened. */
export function useArrivals(tickets, sound, lateKeys) {
  const seen = useRef(null);
  const firstSeen = useRef(new Map());
  const seenLate = useRef(null);
  const [banner, setBanner] = useState(null);
  const bannerTimer = useRef(null);

  useEffect(() => {
    const ids = new Set(tickets.map((t) => t.id));
    if (seen.current === null) { seen.current = ids; return; }
    const fresh = tickets.filter((t) => !seen.current.has(t.id));
    seen.current = ids;
    if (!fresh.length) return;
    fresh.forEach((t) => firstSeen.current.set(t.id, Date.now()));
    setBanner({ at: Date.now(), orders: fresh.map((t) => ({ id: t.id, table: t.table, dineIn: t.dineIn, dishes: t.counts.total })) });
    clearTimeout(bannerTimer.current);
    bannerTimer.current = setTimeout(() => setBanner(null), 9000);
    if (sound) beep("new");
  }, [tickets, sound]);

  useEffect(() => {
    const current = new Set(lateKeys);
    if (seenLate.current === null) { seenLate.current = current; return; }
    const fresh = lateKeys.filter((k) => !seenLate.current.has(k));
    lateKeys.forEach((k) => seenLate.current.add(k));
    if (fresh.length && sound) beep("late");
  }, [lateKeys, sound]);

  useEffect(() => () => clearTimeout(bannerTimer.current), []);

  const isFresh = useCallback((id) => { const t = firstSeen.current.get(id); return !!t && Date.now() - t < 45000; }, []);
  return { banner, dismissBanner: () => setBanner(null), isFresh };
}

/* ── Keep a kitchen screen awake (where the browser supports it) ───── */
export function useWakeLock(enabled) {
  useEffect(() => {
    if (!enabled || !("wakeLock" in navigator)) return undefined;
    let lock = null, cancelled = false;
    const acquire = async () => { try { lock = await navigator.wakeLock.request("screen"); } catch { /* denied — fine */ } };
    acquire();
    const onVis = () => { if (!document.hidden && !cancelled) acquire(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { cancelled = true; document.removeEventListener("visibilitychange", onVis); if (lock) lock.release().catch(() => { }); };
  }, [enabled]);
}

