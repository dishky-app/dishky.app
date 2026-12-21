/**
 * App.js  —  Dishky Admin Panel
 * Root router, global state, socket listener
 */

import { useState, useEffect, useRef, lazy } from "react";
import { Routes, Route, Navigate, useNavigate, useParams } from "react-router-dom";
import SsoLanding from "./pages/SsoLanding";
import PlanBanner from "./components/PlanBanner";
import OrderFloat from "./components/OrderFloat";
import KeepAliveRoutes from "./components/KeepAliveRoutes";

import api from "./api";
import socket from "./socket";

import { useAuth } from "./context/AuthContext";
import { useToast } from "./useToast";
import { buildLoginReminders } from "./utils/loginReminders";
import { fetchLoginDigest } from "./utils/loginDigest";
import useGlobalTooltips from "./hooks/useGlobalTooltips";
import Sidebar from "./components/layout/Sidebar";
import Topbar from "./components/layout/Topbar";
import Login from "./pages/Login";
import ForgotPassword from "./pages/ForgotPassword";
import ForcePasswordReset from "./pages/ForcePasswordReset";
import { SupportList, SupportDetail } from "./pages/Support";

import { useVenue } from "./context/VenueContext";

import "./App.css"; //admin panel

// EVENTS

// STAFFS

// KMS

//SMS

import ThemeSettings from "./ThemeSettings";
import PageLoader from "./components/PageLoader";
import "./Responsive.css"; // keep last: refines every page stylesheet at small widths


// Route pages are code-split: each page downloads the first time it is opened instead of everything
// being in the initial bundle (the admin bundle was ~2.9 MB / 790 kB gzip before this).
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Ingredients = lazy(() => import("./pages/Ingredients"));
const Dishes = lazy(() => import("./pages/Dishes"));
const Categories = lazy(() => import("./pages/Categories"));
const IngredientDetails = lazy(() => import("./pages/IngredientDetails"));
const DishDetails = lazy(() => import("./pages/DishDetails"));
const Payments = lazy(() => import("./pages/Payments"));
const PaymentDetails = lazy(() => import("./pages/PaymentDetails"));
const Stocks = lazy(() => import("./pages/Stocks"));
const Suppliers = lazy(() => import("./pages/purchase/Suppliers"));
const InventoryItems = lazy(() => import("./pages/inventory/InventoryItems"));
const StorageLocations = lazy(() => import("./pages/inventory/StorageLocations"));
const StockOverview = lazy(() => import("./pages/inventory/StockOverview"));
const StockLedger = lazy(() => import("./pages/inventory/StockLedger"));
const PurchaseOrders = lazy(() => import("./pages/purchase/PurchaseOrders"));
const PurchaseSettings = lazy(() => import("./pages/purchase/PurchaseSettings"));
const GoodsReceipts = lazy(() => import("./pages/purchase/GoodsReceipts"));
const SupplierReturns = lazy(() => import("./pages/purchase/SupplierReturns"));
const SupplierMemoDesk = lazy(() => import("./pages/purchase/SupplierMemoDesk"));
const SupplierInvoices = lazy(() => import("./pages/purchase/SupplierInvoices"));
const SupplierPayments = lazy(() => import("./pages/purchase/SupplierPayments"));
const PurchaseReports = lazy(() => import("./pages/purchase/PurchaseReports"));
const InventoryAlerts = lazy(() => import("./pages/inventory/InventoryAlerts"));
const StockAudits = lazy(() => import("./pages/inventory/StockAudits"));
const CreditAccounts = lazy(() => import("./pages/purchase/CreditAccounts"));
const PurchaseRecordDetails = lazy(() => import("./pages/purchase/PurchaseRecordDetails"));
const InventoryRecordDetails = lazy(() => import("./pages/inventory/InventoryRecordDetails"));
const ComboOffers = lazy(() => import("./pages/ComboOffers"));
const Profile = lazy(() => import("./pages/Profile"));
const Todo = lazy(() => import("./pages/Todo"));
const Favourites = lazy(() => import("./pages/Favourites"));
const FavouriteDetails = lazy(() => import("./pages/FavouriteDetails"));
const Orders = lazy(() => import("./pages/Orders"));
const KitchenDisplay = lazy(() => import("./pages/kds/KitchenDisplay"));
const OrderDetails = lazy(() => import("./pages/OrderDetails"));
const Offers = lazy(() => import("./pages/Offers"));
const OfferDetails = lazy(() => import("./pages/OfferDetails"));
const Users = lazy(() => import("./pages/Users"));
const UserDetails = lazy(() => import("./pages/UserDetails"));
const LoyaltySettings = lazy(() => import("./pages/LoyaltySettings"));
const Venues = lazy(() => import("./pages/Venues"));
const Permissions = lazy(() => import("./pages/Permissions"));
const CategoryCards = lazy(() => import("./pages/CategoryCards"));
const AuditLogs = lazy(() => import("./pages/AuditLogs"));
const AuditLogDetails = lazy(() => import("./pages/AuditLogDetails"));
const Documents = lazy(() => import("./pages/Documents"));
const WebsiteBuilder = lazy(() => import("./pages/cms/WebsiteBuilder"));
const EmailTemplates = lazy(() => import("./pages/cms/EmailTemplates"));
const WebsiteEditor = lazy(() => import("./pages/cms/WebsiteEditor"));
const EmailEditor = lazy(() => import("./pages/cms/EmailEditor"));
const Memos = lazy(() => import("./pages/Memos"));
const TrialDishes = lazy(() => import("./pages/TrialDishes"));
const TrialDishDetails = lazy(() => import("./pages/TrialDishDetails"));
const MemoDetails = lazy(() => import("./pages/MemoDetails"));
const BankAccount = lazy(() => import("./pages/BankAccount"));
const DocumentDetails = lazy(() => import("./pages/DocumentDetails"));
const Reservations = lazy(() => import("./pages/events/Reservations"));
const ReservationDetails = lazy(() => import("./pages/events/ReservationDetails"));
const Celebrations = lazy(() => import("./pages/events/Celebrations"));
const CelebrationDetails = lazy(() => import("./pages/events/CelebrationDetails"));
const PreBookings = lazy(() => import("./pages/events/PreBookings"));
const PreBookingDetails = lazy(() => import("./pages/events/PreBookingDetails"));
const Catering = lazy(() => import("./pages/events/Catering"));
const CateringDetails = lazy(() => import("./pages/events/CateringDetails"));
const Events = lazy(() => import("./pages/events/Events"));
const Staffs = lazy(() => import("./pages/staffs/Staffs"));
const StaffChat = lazy(() => import("./pages/staffs/StaffChat"));
const StaffDetails = lazy(() => import("./pages/staffs/StaffDetails"));
const StaffAttendance = lazy(() => import("./pages/staffs/StaffAttendance"));
const StaffSalary = lazy(() => import("./pages/staffs/StaffSalary"));
const StaffCareer = lazy(() => import("./pages/staffs/StaffCareer"));
const StaffTraining = lazy(() => import("./pages/staffs/StaffTraining"));
const Attenders = lazy(() => import("./pages/staffs/Attenders"));
const DailyClosing = lazy(() => import("./pages/closing/DailyClosing"));
const DailyOpening = lazy(() => import("./pages/closing/DailyOpening"));
const ChecklistDetails = lazy(() => import("./pages/closing/ChecklistDetails"));
const WasteManagement = lazy(() => import("./pages/waste/WasteManagement"));
const WasteDetails = lazy(() => import("./pages/waste/WasteDetails"));
const AllWaste = lazy(() => import("./pages/waste/AllWaste"));
const MoneyShortage = lazy(() => import("./pages/waste/MoneyShortage"));
const KitchenRecipe = lazy(() => import("./pages/kitchen/KitchenRecipe"));
const KitchenGrooming = lazy(() => import("./pages/kitchen/KitchenGrooming"));
const KitchenMise = lazy(() => import("./pages/kitchen/KitchenMise"));
const KitchenAssign = lazy(() => import("./pages/kitchen/KitchenAssign"));
const KitchenReports = lazy(() => import("./pages/kitchen/KitchenReports"));
const TableManagement = lazy(() => import("./pages/service/TableManagement"));
const KitchenActivityLog = lazy(() => import("./pages/kitchen/KitchenActivityLog"));
const KitchenSchedules = lazy(() => import("./pages/kitchen/KitchenSchedules"));
const ServiceAssign = lazy(() => import("./pages/service/ServiceAssign"));
const ServiceGrooming = lazy(() => import("./pages/service/ServiceGrooming"));
const ServiceMise = lazy(() => import("./pages/service/ServiceMise"));
const ServiceReports = lazy(() => import("./pages/service/ServiceReports"));
const ServiceActivityLog = lazy(() => import("./pages/service/ServiceActivityLog"));
const ServiceSchedules = lazy(() => import("./pages/service/ServiceSchedules"));
const NotFound = lazy(() => import("./pages/NotFound"));

// Hard input limiter (chars + words)
export const allowTextInput = (
  currentValue,
  nextValue,
  maxChars = 100,
  maxWords = 5
) => {
  if (!nextValue) return "";

  // Normalize spaces only for validation
  const normalized = nextValue.replace(/\s+/g, " ").trim();

  const charCount = normalized.length;
  const wordCount =
    normalized === "" ? 0 : normalized.split(" ").length;

  // Block typing / paste if limit exceeded
  if (charCount > maxChars || wordCount > maxWords) {
    return currentValue;
  }

  return nextValue;
};

// old supplier detail links (/inventory/suppliers/:id) now live under Purchase
function LegacySupplierRedirect() {
  const { id } = useParams();
  return <Navigate to={`/purchase/suppliers/${id}`} replace />;
}

function App() {
  const { toast } = useToast();
  const navigate = useNavigate();
  useGlobalTooltips();
  const { isAuthenticated, isLoading: isAuthLoading, admin, isSuperAdmin: isSuperAdminUser, subscription } = useAuth();
  const subscriptionRef = useRef(null); subscriptionRef.current = subscription;
  const { venueParam, venueId: activeVenueId, isLoading: isVenueLoading } = useVenue();
  const [isAppLoading, setIsAppLoading] = useState(false);
  const [connectionError, setConnectionError] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  // phones / small tablets: the sidebar becomes an off-canvas drawer opened from the top bar
  const MOBILE_NAV_MAX = 768;
  const [isMobileNav, setIsMobileNav] = useState(() => typeof window !== "undefined" && window.innerWidth <= MOBILE_NAV_MAX);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  useEffect(() => {
    const onResize = () => setIsMobileNav(window.innerWidth <= MOBILE_NAV_MAX);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  useEffect(() => { if (!isMobileNav) setMobileNavOpen(false); }, [isMobileNav]);
  const [sortConfig, setSortConfig] = useState({
    key: "id",
    direction: "desc"
  });

  const handleSort = (key) => {
    setSortConfig(prev => {
      if (prev.key === key) {
        return {
          key,
          direction: prev.direction === "asc" ? "desc" : "asc"
        };
      }
      return { key, direction: "asc" };
    });
  };

  // ── Filter state owned here so it survives route unmount/remount ──
  // Sorting is local to each page — no need to persist across navigation.
  const _today = () => new Date().toISOString().split("T")[0];

  const [resFilters, setResFilters] = useState({ filterDate: "", fromDate: _today(), toDate: _today(), preset: "today", slots: new Set(), statuses: new Set(), sources: new Set(), search: "" });
  const [celFilters, setCelFilters] = useState({ fromDate: _today(), toDate: _today(), preset: "today", types: new Set(), statuses: new Set(), search: "" });
  const [preFilters, setPreFilters] = useState({ fromDate: _today(), toDate: _today(), preset: "today", slots: new Set(), statuses: new Set(), search: "" });
  const [catFilters, setCatFilters] = useState({ fromDate: _today(), toDate: _today(), preset: "today", statuses: new Set(), search: "" });
  const [evtFilters, setEvtFilters] = useState({ activeTab: "events", filterEventId: "all", filterStatuses: new Set(), filterFromDate: "", filterToDate: "", bookingsDatePreset: "", searchQuery: "", evtSearch: "", evtFilterStatuses: new Set(["upcoming", "ongoing"]), evtFilterTypes: new Set(), evtFilterPublish: new Set(), evtFromDate: "", evtToDate: "", evtDatePreset: "" });

  const patchRes = (patch) => setResFilters(p => ({ ...p, ...patch }));
  const patchCel = (patch) => setCelFilters(p => ({ ...p, ...patch }));
  const patchPre = (patch) => setPreFilters(p => ({ ...p, ...patch }));
  const patchCat = (patch) => setCatFilters(p => ({ ...p, ...patch }));
  const patchEvt = (patch) => setEvtFilters(p => ({ ...p, ...patch }));

  const resetResFilters = () => setResFilters({ filterDate: "", fromDate: _today(), toDate: _today(), preset: "today", slots: new Set(), statuses: new Set(), sources: new Set(), search: "" });
  const resetCelFilters = () => setCelFilters({ fromDate: _today(), toDate: _today(), preset: "today", types: new Set(), statuses: new Set(), search: "" });
  const resetPreFilters = () => setPreFilters({ fromDate: _today(), toDate: _today(), preset: "today", slots: new Set(), statuses: new Set(), search: "" });
  const resetCatFilters = () => setCatFilters({ fromDate: _today(), toDate: _today(), preset: "today", statuses: new Set(), search: "" });

  const [adminData, setAdminData] = useState({
    categories: [],
    ingredients: [],
    orders: [],
    users: [],
    favourites: [],
    staff: [],
    reservations: [],
    celebrations: [],
    preBookings: [],
    cateringOrders: [],
    events: [],
    kitchenAssign: {},
    staffAccounts: [],
    unlinkedStaff: [],
    roles: [],
  });

  /* ---------------- FETCH DATA ---------------- */
  // Guards against a race between two overlapping fetchAllData() calls —
  // e.g. one firing while activeVenueId is still null (before the venue
  // switcher/own-venue lookup has resolved) and a second firing right
  // after with the real venueId. Without this, whichever response
  // happens to arrive last wins, even if it's the stale/unscoped one —
  // which is what made staff records (and everything else) sometimes
  // come back empty or wrong right after landing on a page.
  const fetchRequestIdRef = useRef(0);

  // Per-endpoint retry with exponential backoff. A transient blip (a
  // dropped wifi/VPN interface mid-request, a momentary backend hiccup)
  // can fail some or all of the ~30 parallel calls in fetchAllData at
  // once; without this, that single moment of bad luck sticks until the
  // next whole-batch retry 3s later (see MAX_RETRIES loop below). Retrying
  // the individual failed call a few times, with increasing delay, lets
  // most blips resolve within the same fetchAllData() pass instead of
  // requiring a full app-level retry cycle.
  // - Only network/5xx errors are retried — a 4xx (permission denied, bad
  //   request, etc.) will fail identically on retry, so retrying it just
  //   burns time for no benefit.
  // - If a newer fetchAllData() has started (requestId went stale), retries
  //   stop immediately rather than keep hammering a request whose result
  //   will be discarded anyway.
  const RETRYABLE_STATUS = (status) => status === undefined || status >= 500;
  const fetchWithRetry = async (path, params, requestId, maxAttempts = 3) => {
    let attempt = 0;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      try {
        return await api.get(path, { params });
      } catch (err) {
        attempt += 1;
        const status = err?.response?.status;
        const isLastAttempt = attempt >= maxAttempts;
        const isStale = requestId !== fetchRequestIdRef.current;
        if (isStale || isLastAttempt || !RETRYABLE_STATUS(status)) throw err;
        // Exponential backoff: 500ms, 1000ms, 2000ms... with a little
        // jitter so a batch of simultaneously-failed requests (e.g. every
        // call failing together on ERR_NETWORK_CHANGED) doesn't retry in
        // one synchronized burst.
        const delay = 500 * 2 ** (attempt - 1) + Math.random() * 250;
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  };

  const fetchAllData = async () => {
    const requestId = ++fetchRequestIdRef.current;
    try {
      const endpoints = [
        "/categories", "/ingredients", "/orders", "/users", "/favourites",
        "/staff", "/grooming", "/mise", "/kitchenAssign", "/recipes",
        "/offers", "/kitchenActivity", "/kitchenSchedules", "/serviceAssign",
        "/serviceGrooming", "/serviceMise", "/serviceActivity",
        "/serviceSchedules", "/tables", "/reservations", "/celebrations",
        "/preBookings", "/cateringOrders", "/events", "/eventBookings",
        "/tasks", "/work-plan", "/staff-auth/admins",
        "/staff-auth/unlinked-staff", "/roles",
      ];

      const settled = await Promise.allSettled(
        endpoints.map((path) => fetchWithRetry(path, venueParam(), requestId))
      );

      // A newer fetchAllData() call has started since this one began —
      // discard this response entirely instead of writing possibly
      // stale/mis-scoped data over whatever the newer call already set.
      if (requestId !== fetchRequestIdRef.current) return;

      // Log each failure individually so a single bad route is visible in
      // the console instead of silently killing every other endpoint. A
      // 403 is an expected "this role can't read this module" outcome, not
      // a bug — logged at info level without the stack trace so it doesn't
      // read as a crash; anything else is a genuine failure worth a full
      // console.error.
      settled.forEach((result, i) => {
        if (result.status !== "rejected") return;
        if (result.reason?.response?.status === 403) {
          console.info(`No permission to read ${endpoints[i]} (expected for this role)`);
        } else {
          console.error(`Failed to fetch ${endpoints[i]}:`, result.reason);
        }
      });

      const dataOf = (i) =>
        settled[i].status === "fulfilled" ? settled[i].value.data : undefined;

      const [
        catRes, ingRes, ordersRes, usersRes, favRes, staffRes, groomRes,
        miseRes, kitchenAssignRes, recipeRes, offerRes, activityRes,
        schedulesRes, serviceAssignRes, serviceGroomRes, serviceMiseRes,
        serviceActivityRes, serviceSchedulesRes, tablesRes, reservationsRes,
        celebrationsRes, preBookingsRes, cateringRes, eventsRes, bookingsRes,
        tasksRes, workPlanRes, staffAccountsRes, unlinkedStaffRes, rolesRes,
      ] = endpoints.map((_, i) => ({ data: dataOf(i) }));

      setAdminData({
        categories: catRes.data || [],
        ingredients: ingRes.data || [],
        orders: ordersRes.data || [],
        users: usersRes.data || [],
        favourites: favRes.data || [],
        staff: staffRes.data || [],
        grooming: groomRes.data || {},
        mise: miseRes.data || {},
        kitchenAssign: kitchenAssignRes.data || {},
        recipes: recipeRes.data || [],
        kitchenActivity: activityRes.data || [],
        kitchenSchedules: schedulesRes.data || [],
        offers: offerRes.data || [],
        serviceAssign: serviceAssignRes.data || {},
        serviceActivity: serviceActivityRes.data || [],
        serviceGrooming: serviceGroomRes.data || {},
        serviceMise: serviceMiseRes.data || {},
        serviceSchedules: serviceSchedulesRes.data || [],
        tables: tablesRes.data || [],
        reservations: reservationsRes.data || [],
        celebrations: celebrationsRes.data || [],
        preBookings: preBookingsRes.data || [],
        cateringOrders: cateringRes.data || [],
        events: eventsRes.data || [],
        eventBookings: bookingsRes.data || [],
        tasks: tasksRes.data?.[0] || {
          kitchen: { mise: [], cleaning: [] },
          service: { mise: [], cleaning: [] }
        },
        workPlan: workPlanRes.data || [],
        staffAccounts: staffAccountsRes.data || [],
        unlinkedStaff: unlinkedStaffRes.data || [],
        roles: rolesRes.data || [],
      });

      // A 403 here means "this role isn't permitted to read this module" —
      // an expected, per-endpoint outcome for anyone who isn't Super Admin,
      // not a connection problem. Only count genuine failures (network
      // errors, 5xx, etc.) toward the connection-error/retry path, or a
      // role-restricted login would otherwise show a misleading "connection
      // error" banner and burn through the retry budget hitting the same
      // permission wall every time.
      const anyGenuineFailure = settled.some(
        (r) => r.status === "rejected" && r.reason?.response?.status !== 403
      );

      // Show a non-blocking error banner if something actually failed, but
      // never let a partial failure keep the app stuck on the loader —
      // the admin shell renders with whatever data did come back.
      setConnectionError(anyGenuineFailure);
      setIsAppLoading(false);
    } catch (err) {
      if (requestId !== fetchRequestIdRef.current) return;
      console.error("Failed to fetch admin data", err);
      setConnectionError(true);
      setIsAppLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated || isAuthLoading || isVenueLoading) return;
    // For anyone pinned to their own venue (everyone except Super Admin),
    // wait until that venue has actually resolved before fetching —
    // isVenueLoading can flip to false a render before admin.venueId is
    // reflected in activeVenueId, which previously let an unscoped (or
    // wrongly-scoped) request slip through and race the correctly-scoped
    // one that follows right after.
    if (isSuperAdminUser && !activeVenueId) return;
    if (!isSuperAdminUser && admin?.venueId && !activeVenueId) return;
    setIsAppLoading(true);
    fetchAllData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isAuthLoading, isVenueLoading, activeVenueId, admin?.venueId]);


  // Auto-retry the initial connection a bounded number of times if it
  // failed, so a genuinely down backend doesn't retry forever — but the
  // admin shell is still visible in the meantime since isAppLoading is
  // cleared above regardless of success/failure.
  const retryCountRef = useRef(0);
  const MAX_RETRIES = 5;
  useEffect(() => {
    if (!isAuthenticated || !connectionError) return;
    if (retryCountRef.current >= MAX_RETRIES) return;
    const retryTimer = setTimeout(() => {
      retryCountRef.current += 1;
      fetchAllData();
    }, 3000);
    return () => clearTimeout(retryTimer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, connectionError]);

  /* ---------------- Login reminder toasts ----------------
     A few seconds after the admin signs in (once per login, once data has loaded) we show the reminders
     that matter today: bookings and what starts soon, out-of-stock / low-stock / expiring ingredients,
     bookings waiting for confirmation and open orders. The full list lives in utils/loginReminders.js. */
  const adminDataRef = useRef(adminData);
  adminDataRef.current = adminData;
  useEffect(() => {
    const KEY = "dishky-login-reminders";
    if (!isAuthenticated) { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } return undefined; }
    try { if (sessionStorage.getItem(KEY)) return undefined; } catch { /* ignore */ }
    const timers = [];
    const t = setTimeout(() => {
      try { sessionStorage.setItem(KEY, "1"); } catch { /* ignore */ }
      // reminders from data already loaded + reminders that need a few extra requests (billing, payments, support, bills, checklists, website…)
      fetchLoginDigest({ api, subscription: subscriptionRef.current, isSuperAdmin: isSuperAdminUser, adminData: adminDataRef.current })
        .catch(() => [])
        .then((extra) => {
          const base = buildLoginReminders(adminDataRef.current).map((r, i) => ({ ...r, p: 1.5 + i / 100 })); // bookings & stock sit just after billing
          [...extra, ...base].sort((a, b) => a.p - b.p).slice(0, 8).forEach((r, i) => timers.push(setTimeout(() => toast[r.type](r.message, "permanent"), i * 900)));
        });
    }, 3500);
    return () => { clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  /* ---------------- Document reminder check (Super Admin only) ----------------
     On login, check for compliance documents (Documents page) whose reminder
     date is today, and surface each as a permanent toast (no auto-close —
     these are compliance deadlines, not transient notifications) that the
     admin has to actively dismiss. Documents isn't part of the global
     adminData preload (Super-Admin-only page), so this fetches it directly.
     Gated to once per calendar day per browser via localStorage so it
     doesn't re-fire on every route change/remount within the same day. */
  useEffect(() => {
    if (!isAuthenticated || !isSuperAdminUser) return;

    const today = new Date().toISOString().slice(0, 10);
    const SEEN_KEY = "docReminderCheckDate";
    if (localStorage.getItem(SEEN_KEY) === today) return;

    api.get("/documents").then((res) => {
      const dueToday = (res.data || []).filter((d) => d.reminderDate === today);
      dueToday.forEach((d) => {
        toast.warning(`Document reminder: "${d.name}" is due today`, "permanent");
      });
      localStorage.setItem(SEEN_KEY, today);
    }).catch((err) => {
      console.error("Failed to check document reminders:", err);
    });
  }, [isAuthenticated, isSuperAdminUser, toast]);

  /* ---------------- SOCKET: join the authenticated "staff" room ----------------
     The server only sends full data-change payloads to sockets that prove an
     admin session (one-time token from GET /socket-token). Re-join on every
     (re)connect, since rooms are lost when the socket reconnects. */
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let cancelled = false;
    const join = async () => {
      try {
        const res = await api.get("/socket-token");
        if (!cancelled && res.data?.token) {
          // chat:register is only accepted once the socket has proven its
          // session, so it must wait for the staff:join acknowledgement.
          socket.emit("staff:join", { token: res.data.token }, (ack) => {
            if (ack && ack.ok && admin?.id) socket.emit("chat:register", { adminId: admin.id });
          });
        }
      } catch { /* session expired etc. — the normal 401 flow handles it */ }
    };
    if (socket.connected) join();
    socket.on("connect", join);
    return () => {
      cancelled = true;
      socket.off("connect", join);
      socket.emit("staff:leave");
    };
  }, [isAuthenticated, admin?.id]);

  /* ---------------- SOCKET: real-time data-change listener ---------------- */
  useEffect(() => {
    if (!isAuthenticated) return;

    const handleDataChange = ({ resource, action, payload }) => {
      setAdminData(prev => {
        switch (resource) {

          // ── Events ──────────────────────────────────────────────────────
          case "events":
            if (action === "created") {
              // Avoid duplicates if our own optimistic update already added it
              const alreadyExists = (prev.events || []).some(e => e.id === payload.id);
              if (alreadyExists) return prev;
              return { ...prev, events: [...(prev.events || []), payload] };
            }
            if (action === "updated") {
              return {
                ...prev,
                events: (prev.events || []).map(e => e.id === payload.id ? payload : e),
              };
            }
            if (action === "deleted") {
              // payload is the string id from the server
              const deletedId = String(payload);
              return {
                ...prev,
                events: (prev.events || []).filter(e => String(e.id) !== deletedId),
                eventBookings: (prev.eventBookings || []).filter(b => String(b.eventId) !== deletedId),
              };
            }
            return prev;

          // ── Event Bookings ───────────────────────────────────────────────
          case "eventBookings":
            if (action === "created") {
              const exists = (prev.eventBookings || []).some(b => b.id === payload.id);
              if (exists) return prev;
              return { ...prev, eventBookings: [...(prev.eventBookings || []), payload] };
            }
            if (action === "updated") {
              return {
                ...prev,
                eventBookings: (prev.eventBookings || []).map(b => b.id === payload.id ? payload : b),
              };
            }
            if (action === "deleted") {
              return {
                ...prev,
                eventBookings: (prev.eventBookings || []).filter(b => String(b.id) !== String(payload)),
              };
            }
            return prev;

          // ── Orders ──────────────────────────────────────────────────────
          // payload is already the full order document, so patch/append in
          // place instead of re-fetching the whole collection. Re-fetching
          // here raced against this tab's own optimistic updates and the
          // Orders page's 5s polling interval, which produced the
          // duplicate/flicker behaviour on that page.
          case "orders": {
            if (action === "created") {
              const alreadyExists = (prev.orders || []).some(o => o.id === payload.id);
              if (alreadyExists) return prev;
              return { ...prev, orders: [...(prev.orders || []), payload] };
            }
            if (action === "updated") {
              const exists = (prev.orders || []).some(o => o.id === payload.id);
              if (!exists) return { ...prev, orders: [...(prev.orders || []), payload] };
              return {
                ...prev,
                orders: (prev.orders || []).map(o =>
                  o.id === payload.id ? payload : o
                ),
              };
            }
            if (action === "deleted") {
              const deletedId = payload?.id ?? payload;
              return {
                ...prev,
                orders: (prev.orders || []).filter(o => String(o.id) !== String(deletedId)),
              };
            }
            return prev;
          }

          // ── Other simple flat resources ─────────────────────────────────
          default: {
            const RESOURCE_KEY_MAP = {
              users: "users",
              categories: "categories",
              ingredients: "ingredients",
              combo: "combo",
              favourites: "favourites",
              staff: "staff",
              careers: "careers",
              holidays: "holidays",
              recipes: "recipes",
              offers: "offers",
              reservations: "reservations",
              celebrations: "celebrations",
              preBookings: "preBookings",
              cateringOrders: "cateringOrders",
              events: "events",
              eventBookings: "eventBookings",
              tables: "tables",
              serviceActivity: "serviceActivity",
              serviceSchedules: "serviceSchedules",
              kitchenActivity: "kitchenActivity",
              kitchenSchedules: "kitchenSchedules",
              tasks: "tasks",
              tablePreferences: "tablePreferences",
              combo_offers: "combo_offers",
            };
            const key = RESOURCE_KEY_MAP[resource];
            if (!key) return prev;

            // ── deleted: remove by id — NO async re-fetch ─────────────────
            // Re-fetching after delete races against the page component's own
            // setAdminData call: the fetch resolves ~50-200 ms later and writes
            // the stale list back, making the deleted row reappear until reload.
            if (action === "deleted") {
              const deletedId = payload?.id ?? payload;
              if (!deletedId) return prev;
              return {
                ...prev,
                [key]: (prev[key] || []).filter(
                  item => String(item.id) !== String(deletedId)
                )
              };
            }

            // ── created: append in place ──────────────────────────────────
            if (action === "created" && payload) {
              const alreadyExists = (prev[key] || []).some(
                item => String(item.id) === String(payload.id)
              );
              if (alreadyExists) return prev;
              return { ...prev, [key]: [...(prev[key] || []), payload] };
            }

            // ── updated: patch in place ───────────────────────────────────
            if (action === "updated" && payload) {
              const exists = (prev[key] || []).some(
                item => String(item.id) === String(payload.id)
              );
              if (!exists) return prev;
              return {
                ...prev,
                [key]: (prev[key] || []).map(item =>
                  String(item.id) === String(payload.id) ? payload : item
                )
              };
            }

            // ── unknown action: safe fallback re-fetch ────────────────────
            api.get(`/${resource}`).then(r => {
              setAdminData(p => ({ ...p, [key]: r.data || [] }));
            }).catch(() => { });
            return prev;
          }
        }
      });
    };

    socket.on("data-change", handleDataChange);

    // Booking notifications
    const handleNewBooking = ({ message, route }) => {
      toast.booking(message, () => navigate(route));
    };
    socket.on("new-booking", handleNewBooking);

    return () => {
      socket.off("data-change", handleDataChange);
      socket.off("new-booking", handleNewBooking);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, toast]);

  /* ---------------- INGREDIENT CRUD ---------------- */
  const addIngredient = async (ingredient) => {
    try {
      await api.post("/ingredients", ingredient, { params: venueParam() });
    } catch (err) {
      console.error("Add ingredient failed:", err);
    }
  };

  const addStaff = async (staff) => {
    try {
      await api.post("/staff", staff, { params: venueParam() });
      // State update handled by socket data-change handler
    } catch (err) {
      console.error("Add staff failed:", err.response?.data || err.message);
    }
  };

  const updateStaff = async (id, updated) => {
    try {
      await api.put(`/staff/${id}`, updated);
      // State update handled by socket data-change handler
    } catch (err) {
      console.error("Update staff failed:", err.response?.data || err.message);
    }
  };

  const deleteStaff = async (id) => {
    try {
      await api.delete(`/staff/${id}`);
      setAdminData(prev => ({
        ...prev,
        staff: prev.staff.filter(s => s.id !== id)
      }));
    } catch (err) {
      console.error("Delete staff failed:", err.response?.data || err.message);
    }
  };

  const updateIngredient = async (id, updated) => {
    try {
      await api.put(`/ingredients/${id}`, updated);
      // State update handled by socket data-change handler
    } catch (err) {
      console.error("Update ingredient failed:", err);
    }
  };

  const deleteIngredient = async (id) => {
    try {
      await api.delete(`/ingredients/${id}`);

      setAdminData(prev => ({
        ...prev,
        ingredients: prev.ingredients.filter(i => i.id !== id)
      }));
    } catch (err) {
      console.error("Delete ingredient failed:", err);
    }
  };

  /* ---------------- AUTH GUARD ---------------- */
  // Wait for the initial GET /staff-auth/me check to resolve before
  // deciding whether to show the login screen — otherwise a logged-in
  // admin would flash the login page on every reload while the session
  // cookie is still being verified against the server.
  if (isAuthLoading) {
    return <PageLoader label="Checking session…" />;
  }

  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/sso" element={<SsoLanding />} />
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }

  // Migrated accounts (created from HR staff records) carry a temp
  // password and mustResetPassword=true — block the app shell until
  // they set their own password.
  if (admin?.mustResetPassword) {
    return <ForcePasswordReset />;
  }

  // First letter of every word upper-cased, the rest left as typed (so GTR / MRK stay as entered).
  // Applied on every keystroke, so a trailing space is kept while typing the next word.
  const toCamelCase = (value) =>
    String(value ?? "")
      .replace(/\s+/g, " ")
      .replace(/^\s/, "")
      .replace(/(^|\s)(\S)/g, (_, sep, ch) => sep + ch.toUpperCase());

  const generateIdFromName = (name) =>
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s]/g, "")
      .replace(/\s+/g, "_");

  /* ---------------- ADMIN LAYOUT ---------------- */
  return (
    <div className="app">
      <Sidebar
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
        mobile={isMobileNav}
        mobileOpen={mobileNavOpen}
        onMobileClose={() => setMobileNavOpen(false)}
      />
      {isMobileNav && (
        <div
          className={`sidebar-backdrop${mobileNavOpen ? " show" : ""}`}
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className={`app-main ${isMobileNav ? "mobile" : isSidebarOpen ? "expanded" : "collapsed"}`}>
        <Topbar
          onMenu={isMobileNav ? () => setMobileNavOpen(true) : null}
          admin={admin}
          adminData={adminData}
          setAdminData={setAdminData}
        />

        <PlanBanner />
        <OrderFloat orders={adminData.orders} />

        <div className="page">
          {isAppLoading && (
            <PageLoader
              fill
              label={connectionError ? "Reconnecting to the server…" : "Connecting to the server…"}
            />
          )}
          <KeepAliveRoutes>
            <Route
              path="/"
              element={
                <Dashboard
                  adminData={adminData}
                  orders={adminData.orders}
                />
              }
            />

            <Route path="/purchase/suppliers" element={<Suppliers />} />
            <Route path="/inventory/suppliers" element={<Navigate to="/purchase/suppliers" replace />} />
            <Route path="/inventory/suppliers/:id" element={<LegacySupplierRedirect />} />
            <Route path="/purchase/credit" element={<CreditAccounts />} />
            <Route path="/inventory/items" element={<InventoryItems />} />
            <Route path="/inventory/locations" element={<StorageLocations />} />
            <Route path="/inventory/stock" element={<StockOverview />} />
            <Route path="/inventory/ledger" element={<StockLedger />} />
            <Route path="/purchase/orders" element={<PurchaseOrders />} />
            <Route path="/purchase/receipts" element={<GoodsReceipts />} />
            <Route path="/purchase/returns" element={<SupplierReturns />} />
            <Route path="/purchase/memos" element={<SupplierMemoDesk />} />
            <Route path="/purchase/invoices" element={<SupplierInvoices />} />
            <Route path="/purchase/payments" element={<SupplierPayments />} />
            <Route path="/purchase/reports" element={<PurchaseReports />} />
            <Route path="/purchase/settings" element={<PurchaseSettings />} />
            <Route path="/inventory/alerts" element={<InventoryAlerts />} />
            <Route path="/inventory/audits" element={<StockAudits />} />
            <Route path="/purchase/suppliers/:id" element={<PurchaseRecordDetails kind="suppliers" />} />
            <Route path="/inventory/items/:id" element={<InventoryRecordDetails kind="items" />} />
            <Route path="/purchase/orders/:id" element={<PurchaseRecordDetails kind="orders" />} />
            <Route path="/purchase/receipts/:id" element={<PurchaseRecordDetails kind="receipts" />} />
            <Route path="/purchase/returns/:id" element={<PurchaseRecordDetails kind="returns" />} />
            <Route path="/purchase/invoices/:id" element={<PurchaseRecordDetails kind="invoices" />} />
            <Route path="/purchase/payments/:id" element={<PurchaseRecordDetails kind="payments" />} />
            <Route path="/inventory/audits/:id" element={<InventoryRecordDetails kind="audits" />} />

            <Route path="/profile" element={<Profile />} />
            <Route path="/todo" element={<Todo />} />

            <Route
              path="/categories"
              element={
                <Categories
                  adminData={adminData}
                  setAdminData={setAdminData}
                  toCamelCase={toCamelCase}
                  sortConfig={sortConfig}
                  handleSort={handleSort}
                />
              }
            />

            <Route
              path="/ingredients"
              element={
                <Ingredients
                  adminData={adminData}
                  setAdminData={setAdminData}
                  onAdd={addIngredient}
                  onUpdate={updateIngredient}
                  onDelete={deleteIngredient}
                  toCamelCase={toCamelCase}
                  sortConfig={sortConfig}
                  handleSort={handleSort}
                />
              }
            />

            <Route
              path="/ingredients/:ingredientId"
              element={
                <IngredientDetails
                  adminData={adminData}
                  setAdminData={setAdminData}
                  toCamelCase={toCamelCase}
                  generateIdFromName={generateIdFromName}
                />
              }
            />

            <Route
              path="/dishes/:categoryId?"
              element={
                <Dishes
                  adminData={adminData}
                  setAdminData={setAdminData}
                  toCamelCase={toCamelCase}
                  sortConfig={sortConfig}
                  handleSort={handleSort}
                />
              }
            />

            <Route
              path="/dishes/:categoryId/:dishId"
              element={
                <DishDetails
                  adminData={adminData}
                  setAdminData={setAdminData}
                  toCamelCase={toCamelCase}
                  generateIdFromName={generateIdFromName}
                />
              }
            />

            <Route
              path="/stocks"
              element={
                <Stocks
                  adminData={adminData}
                  setAdminData={setAdminData}
                  sortConfig={sortConfig}
                  handleSort={handleSort}
                />
              }
            />

            <Route path="/combo-offers" element={<ComboOffers />} />

            <Route
              path="/favourites"
              element={
                <Favourites
                  adminData={adminData}
                  sortConfig={sortConfig}
                  handleSort={handleSort}
                />
              }
            />

            <Route
              path="/favourites/:dishId"
              element={<FavouriteDetails adminData={adminData} />}
            />

            <Route
              path="/orders"
              element={
                <Orders
                  adminData={adminData}
                  setAdminData={setAdminData}
                  handleSort={handleSort}
                  sortConfig={sortConfig}
                />
              }
            />

            <Route
              path="/kitchen-display"
              element={<KitchenDisplay adminData={adminData} setAdminData={setAdminData} />}
            />

            <Route path="/payments" element={<Payments />} />
            <Route path="/payments/:paymentId" element={<PaymentDetails />} />

            <Route path="/reservations" element={
              <Reservations adminData={adminData} setAdminData={setAdminData}
                filters={resFilters} patchFilters={patchRes}
                onResetFilters={resetResFilters}
              />} />
            <Route path="/reservations/:id" element={<ReservationDetails adminData={adminData} setAdminData={setAdminData} />} />

            <Route path="/celebrations" element={
              <Celebrations adminData={adminData} setAdminData={setAdminData}
                filters={celFilters} patchFilters={patchCel}
                onResetFilters={resetCelFilters}
              />} />
            <Route path="/celebrations/:id" element={<CelebrationDetails adminData={adminData} setAdminData={setAdminData} />} />

            <Route path="/prebookings" element={
              <PreBookings adminData={adminData} setAdminData={setAdminData}
                filters={preFilters} patchFilters={patchPre}
                onResetFilters={resetPreFilters}
              />} />
            <Route path="/prebookings/:id" element={<PreBookingDetails adminData={adminData} />} />

            <Route path="/catering" element={
              <Catering adminData={adminData} setAdminData={setAdminData}
                filters={catFilters} patchFilters={patchCat}
                onResetFilters={resetCatFilters}
              />} />
            <Route path="/catering/:id" element={<CateringDetails adminData={adminData} />} />

            <Route
              path="/events"
              element={
                <Events
                  adminData={adminData}
                  setAdminData={setAdminData}
                  filters={evtFilters}
                  patchFilters={patchEvt}
                />
              }
            />

            <Route
              path="/orders/:orderId"
              element={
                <OrderDetails
                  orders={adminData.orders}
                  menu={adminData}
                />
              }
            />

            <Route
              path="/users"
              element={
                <Users
                  sortConfig={sortConfig}
                  handleSort={handleSort}
                  users={adminData.users}
                  setAdminData={setAdminData}
                />
              }
            />

            <Route
              path="/users/:userId"
              element={
                <UserDetails
                  users={adminData.users}
                  setAdminData={setAdminData}
                />
              }
            />

            <Route path="/users-loyalty-settings" element={<LoyaltySettings />} />

            <Route
              path="/staffs"
              element={
                <Staffs
                  adminData={adminData}
                  setAdminData={setAdminData}
                  onAdd={addStaff}
                  onUpdate={updateStaff}
                  onDelete={deleteStaff}
                  sortConfig={sortConfig}
                  handleSort={handleSort}
                />
              }
            />

            <Route
              path="/staff/:staffId"
              element={
                <StaffDetails
                  adminData={adminData}
                  setAdminData={setAdminData}
                />
              }
            />

            <Route
              path="/staff-attendance"
              element={
                <StaffAttendance
                  adminData={adminData}
                  setAdminData={setAdminData}
                />
              }
            />

            <Route path="/staff-salary" element={<StaffSalary adminData={adminData} setAdminData={setAdminData} />} />
            <Route path="/staff-career" element={<StaffCareer adminData={adminData} setAdminData={setAdminData} />} />
            <Route path="/waste" element={<Navigate to="/waste/all" replace />} />
            <Route path="/waste/all" element={<AllWaste />} />
            <Route path="/waste/all/:wasteId" element={<WasteDetails />} />
            <Route path="/waste/report" element={<WasteManagement />} />
            <Route path="/waste/shortage" element={<MoneyShortage />} />
            <Route path="/daily-opening" element={<DailyOpening />} />
            <Route path="/daily-opening/:id" element={<ChecklistDetails kind="opening" />} />
            <Route path="/daily-closing" element={<DailyClosing />} />
            <Route path="/daily-closing/:id" element={<ChecklistDetails kind="closing" />} />
            <Route path="/attenders" element={<Attenders />} />
            <Route path="/staff-training" element={<StaffTraining adminData={adminData} setAdminData={setAdminData} />} />
            <Route path="/staff-chat" element={<StaffChat />} />

            <Route
              path="/kitchen-assign"
              element={<KitchenAssign adminData={adminData} setAdminData={setAdminData} />}
            />

            <Route
              path="/kitchen-mise"
              element={<KitchenMise adminData={adminData} setAdminData={setAdminData} />}
            />

            <Route
              path="/kitchen-grooming"
              element={<KitchenGrooming adminData={adminData} setAdminData={setAdminData} />}
            />

            <Route
              path="/kitchen-recipe"
              element={<KitchenRecipe adminData={adminData} setAdminData={setAdminData} />}
            />
            <Route path="/kitchen-reports" element={<KitchenReports adminData={adminData} />} />

            <Route
              path="/kitchen-activity"
              element={<KitchenActivityLog adminData={adminData} />}
            />

            <Route
              path="/kitchen-schedules"
              element={
                <KitchenSchedules
                  adminData={adminData}
                  setAdminData={setAdminData}
                />
              }
            />

            <Route
              path="/tables"
              element={
                <TableManagement
                  adminData={adminData}
                  setAdminData={setAdminData}
                />
              }
            />

            <Route path="/service-assign" element={
              <ServiceAssign adminData={adminData} setAdminData={setAdminData} />
            } />

            <Route path="/service-grooming" element={
              <ServiceGrooming adminData={adminData} setAdminData={setAdminData} />
            } />

            <Route path="/service-mise" element={
              <ServiceMise adminData={adminData} setAdminData={setAdminData} />
            } />

            <Route path="/service-reports" element={
              <ServiceReports adminData={adminData} />
            } />

            <Route
              path="/service-activity"
              element={<ServiceActivityLog adminData={adminData} />}
            />

            <Route
              path="/service-schedules"
              element={
                <ServiceSchedules
                  adminData={adminData}
                  setAdminData={setAdminData}
                />
              }
            />

            <Route path="/offers"
              element={
                <Offers
                  adminData={adminData}
                  setAdminData={setAdminData}
                />
              }
            />

            <Route path="/offers/:offerId"
              element={
                <OfferDetails
                  adminData={adminData}
                  setAdminData={setAdminData}
                />
              }
            />

            <Route path="/theme-settings" element={<ThemeSettings />} />

            <Route path="/venues" element={<Venues />} />
            <Route path="/permissions" element={<Permissions />} />
            <Route path="/support" element={<SupportList />} />
            <Route path="/support/:ticketId" element={<SupportDetail />} />
            <Route path="/category-cards" element={<CategoryCards />} />
            <Route path="/audit-logs" element={<AuditLogs />} />
            <Route path="/audit-logs/:id" element={<AuditLogDetails />} />

            <Route path="/website" element={<WebsiteBuilder />} />
            <Route path="/email-templates" element={<EmailTemplates />} />
            <Route path="/website/editor/:cid" element={<WebsiteEditor />} />
            <Route path="/website/editor" element={<Navigate to="/website" replace />} />
            <Route path="/email-templates/:id" element={<EmailTemplates />} />
            <Route path="/email-templates/:id/edit" element={<EmailEditor />} />
            <Route path="/website/templates/:id" element={<WebsiteBuilder />} />
            <Route path="/documents" element={<Documents sortConfig={sortConfig} handleSort={handleSort} />} />
            <Route path="/documents/:docId" element={<DocumentDetails />} />
            <Route path="/memos" element={<Memos adminData={adminData} sortConfig={sortConfig} handleSort={handleSort} />} />
            <Route path="/trial-dishes" element={<TrialDishes adminData={adminData} />} />
            <Route path="/trial-dishes/:id" element={<TrialDishDetails />} />
            <Route path="/memos/:memoId" element={<MemoDetails adminData={adminData} />} />
            <Route path="/bank-account" element={<BankAccount />} />

            <Route path="/login" element={<Navigate to="/" replace />} />
            <Route path="*" element={<NotFound />} />
          </KeepAliveRoutes>
        </div>
      </div>
    </div>
  );
}

export default App;

// ─────────────────────────────────────────────────────
// Utility exports (shared across all pages)
// ─────────────────────────────────────────────────────

export const sortArray = (data, sortConfig) => {
  if (!sortConfig.key) return data;

  return [...data].sort((a, b) => {
    const aVal = a[sortConfig.key];
    const bVal = b[sortConfig.key];

    if (aVal == null || bVal == null) return 0;

    if (typeof aVal === "string") {

      const aStr = (aVal ?? "").toLowerCase().trim();
      const bStr = (bVal ?? "").toLowerCase().trim();

      return sortConfig.direction === "asc"
        ? aStr.localeCompare(bStr)
        : bStr.localeCompare(aStr);
    }

    return sortConfig.direction === "asc"
      ? aVal - bVal
      : bVal - aVal;
  });
};

// Reusable empty table row
export const EmptyRow = ({ colSpan, message = "No data available" }) => (
  <tr>
    <td
      colSpan={colSpan}
      style={{
        textAlign: "center",
        padding: "20px",
        color: "#777",
        fontSize: "14px",
        fontWeight: 500
      }}
    >
      {message}
    </td>
  </tr>
);

// Same "no data" styling as EmptyRow, for card/grid pages that aren't
// tables (e.g. Events) — keeps the empty-state look consistent across
// every page regardless of layout.
export const EmptyState = ({ message = "No data available" }) => (
  <div
    style={{
      textAlign: "center",
      padding: "20px",
      color: "#777",
      fontSize: "14px",
      fontWeight: 500
    }}
  >
    {message}
  </div>
);

export const resolveCategoryAndSubCategory = (categories, id) => {
  let category = categories.find(c => c.id === id);
  let subCategory = null;

  if (!category) {
    for (const cat of categories) {
      const found = (cat.subCategories || []).find(sub => sub.id === id);
      if (found) {
        category = cat;
        subCategory = found;
        break;
      }
    }
  }

  return { category, subCategory };
};

export const formatDisplayDate = (date) => {
  if (!date) return "—";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "—";
  return `${String(d.getDate()).padStart(2, "0")}-${String(
    d.getMonth() + 1
  ).padStart(2, "0")}-${d.getFullYear()}`;
};

// Hand-rolled rather than toLocaleTimeString("en-IN", ...): that locale
// renders the AM/PM marker lowercase on this stack ("2:30 pm"), which
// fails the "HH:MM AM/PM uppercase" format required everywhere in this
// app. Building it manually guarantees "2:30 PM" every time.
export const formatIndianTime = (dateStr, timeStr) => {
  if (!dateStr || !timeStr) return "—";

  const dateTime = new Date(`${dateStr}T${timeStr}`);
  if (isNaN(dateTime.getTime())) return timeStr;

  const h = dateTime.getHours();
  const m = dateTime.getMinutes();
  const ap = h >= 12 ? "PM" : "AM";
  return `${String(h % 12 || 12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ap}`;
};

// ─────────────────────────────────────────────────────
// Date utilities
// ─────────────────────────────────────────────────────

// Safe local date key (NO timezone bug)
export const getTodayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Clean formatted date (UI)
export const getTodayFormatted = () => {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
};

// Full readable date (optional)
export const getTodayFull = () => {
  return new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
};

export const getTomorrowKey = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);

  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const getTomorrowFormatted = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);

  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
};