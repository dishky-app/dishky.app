/**
 * payments.js — Dishky Razorpay UPI QR Payment System
 *
 * Generates a real, gateway-verified UPI QR for a restaurant order/bill
 * using Razorpay's QR Code API (POST /v1/qr_codes, type: "upi_qr"), and
 * verifies payment via Razorpay's webhook — NOT a manual "Mark as Paid"
 * click. This replaces the earlier plain `upi://pay?...` deep-link
 * design (see CHANGELOG / git history for that version's rationale),
 * now that the store wants gateway-verified payment instead of a
 * human checking their own UPI app before confirming.
 *
 * HOW A PAYMENT IS VERIFIED NOW
 * ------------------------------
 * 1. POST /payments/orders creates a Razorpay QR code (single_use,
 *    fixed_amount) for the exact bill amount and stores a local
 *    Payment record (PENDING) referencing it.
 * 2. The admin panel displays qrCode.image_url (a real Razorpay-hosted
 *    QR image) in the order preview modal, and encodes
 *    qrCode.image_content (the underlying upi://pay?... string) into
 *    the printed receipt's QR — the thermal printer bridge just draws
 *    a QR from a string either way, so it needs no changes.
 * 3. The customer scans and pays with any UPI app.
 * 4. Razorpay POSTs a `qr_code.credited` webhook to
 *    POST /payments/webhook the moment the payment is captured. This
 *    route verifies the HMAC-SHA256 signature (X-Razorpay-Signature)
 *    against the RAW request body before trusting anything in it, then
 *    marks the matching Payment record PAID and the linked order's
 *    paymentStatus "completed" — no admin click required.
 * 5. If Razorpay instead reports the payment failed (`payment.failed`)
 *    or the QR closes without being paid, the Payment record is marked
 *    FAILED with whatever reason Razorpay gives (bank decline, user
 *    cancelled, etc.), so staff can see why and get the customer to
 *    retry rather than stare at a QR that silently stopped working.
 *
 * WHY THE WEBHOOK ROUTE HAS NO requireAuth
 * ------------------------------------------
 * Razorpay's servers call this route directly — there is no admin
 * session, cookie, or bearer token to check. Trust instead comes
 * entirely from the HMAC signature check (constant-time compare,
 * computed over the untouched raw body — see server.js's express.json
 * `verify` hook for where req.rawBody is captured). A request with a
 * missing or invalid signature is rejected before any DB write happens.
 *
 * IDEMPOTENCY
 * ------------
 * Razorpay retries webhooks on a backoff schedule if it doesn't get a
 * 200 back quickly, and the same event can genuinely arrive twice.
 * Every state-changing branch below re-checks the record's current
 * status first and no-ops (still returns 200) if it's already in the
 * target state, so a duplicate delivery can never double-fire
 * markOrderPaid, double-log an audit entry, or clobber a later status
 * with a stale retried one.
 */

const mongoose = require("mongoose");
const { validateWebhookSignature } = require("razorpay/dist/utils/razorpay-utils");
const { BankAccount } = require("./bankAccount");
const { asPlainString, safeErrorMessage } = require("../../core/validation");

/* ─────────────────────────────────────────
   RAZORPAY CLIENT
───────────────────────────────────────── */
// Credentials are PER RESTAURANT (gatewayCredentials.js): customers' money must
// settle in the restaurant's own Razorpay account. Platform-owned ("internal")
// restaurants may fall back to the server's RAZORPAY_* env vars.
const gateway = require("./gatewayCredentials");
const { restaurantBySlug } = require("../platform/tenantResolver");
const { runInTenant } = require("../../core/tenancy");
const { buildLimiter } = require("../../core/rateLimitStore");

async function getRazorpayClient(req) {
  const internal = !!(req && req.tenant && req.tenant.restaurant && req.tenant.restaurant.internal);
  const creds = await gateway.getCredentials({ allowEnvFallback: internal });
  return creds ? gateway.clientFor(creds) : null;
}

/* ─────────────────────────────────────────
   SCHEMA — one doc per Razorpay QR generated for a bill
───────────────────────────────────────── */
const paymentSchema = new mongoose.Schema(
  {
    id: { type: String, unique: true }, // our own generated id, see newPaymentId()
    orderId: { type: String, required: true, index: true }, // restaurant order's id — every route below checks this
    billNo: { type: Number, default: null }, // for split bills, which bill this covers
    amount: { type: Number, required: true }, // exact amount the QR was created for — never re-derived later
    currency: { type: String, default: "INR" },

    // Razorpay-side identifiers
    razorpayQrId: { type: String, default: "", index: true }, // qr_... (QR Codes API) or plink_... (payment-link fallback) — what the webhook is matched against
    source: { type: String, enum: ["qr", "link", "gateway"], default: "qr" }, // which Razorpay product produced this record
    qrImageUrl: { type: String, default: "" }, // hosted QR image to display on-screen; empty for "link" records (the panel draws the QR from qrImageContent)
    qrImageContent: { type: String, default: "" }, // upi://pay?... string (or payment-link URL) — what the QR encodes on screen and on the printer
    razorpayPaymentId: { type: String, default: null }, // pay_... — set once the webhook reports a captured payment
    method: { type: String, default: null }, // e.g. "upi" — from the webhook's payment entity
    vpa: { type: String, default: null }, // payer's VPA, from the webhook's payment entity (informational only)

    status: {
      type: String,
      enum: ["PENDING", "PAID", "FAILED"],
      default: "PENDING",
    },
    failureReason: { type: String, default: null }, // set when status is FAILED — Razorpay's own description, or a bank/user-side note

    // Full transaction detail, copied from Razorpay's payment entity (webhook or "Sync with Razorpay")
    gatewayStatus: { type: String, default: null }, // Razorpay's own status: created / authorized / captured / refunded / failed
    razorpayOrderId: { type: String, default: null }, // order_...
    referenceId: { type: String, default: null }, // bank reference — UPI RRN / bank transaction id (what the customer's UPI app shows as "UPI Ref No")
    upiTransactionId: { type: String, default: null },
    contact: { type: String, default: null },
    email: { type: String, default: null },
    bank: { type: String, default: null },
    wallet: { type: String, default: null },
    cardNetwork: { type: String, default: null },
    cardLast4: { type: String, default: null },
    international: { type: Boolean, default: false },
    captured: { type: Boolean, default: null },
    fee: { type: Number, default: null }, // Razorpay fee, rupees
    tax: { type: Number, default: null }, // GST on the fee, rupees
    amountRefunded: { type: Number, default: 0 },
    refundStatus: { type: String, default: null },
    errorCode: { type: String, default: null },
    errorSource: { type: String, default: null }, // customer / bank / business / gateway
    errorStep: { type: String, default: null }, // payment_authentication / payment_authorization …
    errorReason: { type: String, default: null },
    errorDescription: { type: String, default: null },
    gatewayCreatedAt: { type: Date, default: null }, // when Razorpay recorded the payment
    expiresAt: { type: Date, default: null }, // when the QR / link auto-closes
    closeReason: { type: String, default: null },
    lastSyncedAt: { type: Date, default: null },
    acquirerData: { type: mongoose.Schema.Types.Mixed, default: null },
    events: { type: [new mongoose.Schema({ event: String, eventId: String, status: String, note: String, at: { type: Date, default: Date.now } }, { _id: false })], default: [] }, // webhook / sync timeline, newest last
    confirmedAt: { type: Date, default: null }, // when the webhook marked this PAID
    venueId: { type: String, default: null },
    createdBy: { type: String, default: null }, // admin who opened the bill/generated the QR
  },
  { timestamps: true, versionKey: false }
);

const Payment = mongoose.model("Payment", paymentSchema, "payments");

function newPaymentId(orderId) {
  return `pay_${orderId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function safePayment(doc) {
  if (!doc) return doc;
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  delete obj._id;
  return obj;
}

const rupees = (paise) => (paise == null || paise === "" || Number.isNaN(Number(paise)) ? null : Math.round(Number(paise)) / 100);
const clip = (v) => (v == null ? null : String(v).slice(0, 500));

/** Copies everything useful from a Razorpay payment entity onto our record (never touches status — callers decide that). */
function applyPaymentEntity(local, e) {
  if (!e || typeof e !== "object") return;
  const a = e.acquirer_data || {};
  if (e.id) local.razorpayPaymentId = e.id;
  local.gatewayStatus = e.status || local.gatewayStatus;
  local.razorpayOrderId = e.order_id || local.razorpayOrderId;
  local.method = e.method || local.method;
  local.vpa = e.vpa || local.vpa;
  local.referenceId = clip(a.rrn || a.upi_transaction_id || a.bank_transaction_id || a.auth_code || local.referenceId);
  local.upiTransactionId = clip(a.upi_transaction_id || local.upiTransactionId);
  local.contact = clip(e.contact || local.contact);
  local.email = clip(e.email || local.email);
  local.bank = clip(e.bank || local.bank);
  local.wallet = clip(e.wallet || local.wallet);
  if (e.card) { local.cardNetwork = clip(e.card.network); local.cardLast4 = clip(e.card.last4); }
  if (typeof e.international === "boolean") local.international = e.international;
  if (typeof e.captured === "boolean") local.captured = e.captured;
  if (e.fee != null) local.fee = rupees(e.fee);
  if (e.tax != null) local.tax = rupees(e.tax);
  if (e.amount_refunded != null) local.amountRefunded = rupees(e.amount_refunded) || 0;
  local.refundStatus = e.refund_status || local.refundStatus;
  if (e.created_at) local.gatewayCreatedAt = new Date(e.created_at * 1000);
  if (e.error_code || e.error_description) {
    local.errorCode = clip(e.error_code); local.errorSource = clip(e.error_source); local.errorStep = clip(e.error_step);
    local.errorReason = clip(e.error_reason); local.errorDescription = clip(e.error_description);
  }
  if (Object.keys(a).length) local.acquirerData = a;
}

function pushEvent(local, event, { eventId, status, note } = {}) {
  if (eventId && (local.events || []).some((x) => x.eventId === eventId)) return false; // duplicate delivery
  local.events = [...(local.events || []).slice(-29), { event, eventId: eventId || null, status: status || local.status, note: note || null, at: new Date() }];
  return true;
}

/**
 * Marks the linked restaurant order's paymentStatus. Best-effort: a
 * failure here never blocks the webhook/confirm response itself, since
 * the Payment doc (the source of truth for status) is already saved by
 * the time this runs.
 */
async function setOrderPaymentStatus(getModel, emitChange, orderId, paymentStatus) {
  if (!getModel || !orderId) return;
  try {
    const OrderModel = getModel("orders");
    const updated = await OrderModel.findOneAndUpdate(
      { id: orderId },
      { $set: { paymentStatus } },
      { returnDocument: "after" }
    ).lean();
    if (updated) {
      delete updated._id;
      emitChange && emitChange("orders", "updated", updated);
    }
  } catch (err) {
    console.warn(`Could not set order paymentStatus="${paymentStatus}" for order`, orderId, err.message);
  }
}

/* ─────────────────────────────────────────
   ROUTES. Mounted at /payments.
───────────────────────────────────────── */
function buildRouter({ requireAuth, requirePerm, logAudit, emitChange, getModel, expireCustomerSessionsForOrder }) {
  const express = require("express");
  const router = express.Router();

  // Cashier-facing QR routes (create / poll a bill's QR) follow the Orders
  // permission — anyone who can open a bill must be able to show its QR.
  // The Payments admin screen (list / detail) follows its own "payments"
  // module. Falls back to plain auth if no permission helper is supplied.
  const ordersRead = requirePerm ? [requireAuth, requirePerm("orders", "read")] : [requireAuth];
  const paymentsRead = requirePerm ? [requireAuth, requirePerm("payments", "read")] : [requireAuth];

  function venueFilterFor(req) {
    if (req.admin?.roleGroup === "Super Admin") {
      const venueId = asPlainString(req.query.venueId);
      return venueId ? { venueId } : {};
    }
    return { venueId: req.admin?.venueId || null };
  }

  async function resolveOrderVenue(orderId) {
    if (!getModel || !orderId) return null;
    try {
      const order = await getModel("orders").findOne({ id: orderId }).select("venueId").lean();
      return order ? order.venueId || null : null;
    } catch {
      return null;
    }
  }

  function canAccessVenue(req, venueId) {
    if (req.admin?.roleGroup === "Super Admin") return true;
    return !!venueId && venueId === req.admin?.venueId;
  }

  // POST /payments/orders — generate a Razorpay UPI QR for a bill
  router.post("/orders", ...ordersRead, async (req, res) => {
    try {
      const razorpay = await getRazorpayClient(req);
      if (!razorpay) {
        return res.status(503).json({
          error: "UPI payments are not set up yet. A Super Admin can add the restaurant's Razorpay keys under Payments settings.",
          code: "PAYMENT_GATEWAY_NOT_CONFIGURED",
        });
      }

      const { orderId, amount, billNo } = req.body;
      if (!orderId || !(Number(amount) > 0)) {
        return res.status(400).json({ error: "orderId and a positive amount are required" });
      }

      const orderVenueId = await resolveOrderVenue(orderId);
      if (!canAccessVenue(req, orderVenueId)) {
        return res.status(404).json({ error: "Order not found" });
      }

      // The order must exist and must not already be settled — otherwise a
      // second QR for a paid bill (or for a mistyped/nonexistent order id,
      // which Super Admin could previously create) invites a double payment.
      const orderDoc = await getModel("orders").findOne({ id: orderId }).select("paymentStatus").lean();
      if (!orderDoc) return res.status(404).json({ error: "Order not found" });
      const alreadyPaid = await Payment.findOne({
        orderId,
        billNo: billNo ?? null,
        status: "PAID",
      }).lean();
      const orderSettled = String(orderDoc.paymentStatus || "").toLowerCase() === "completed";
      // Split bills share one order, and the order flips to "completed" as soon as
      // the first bill is paid — so the order-level flag only blocks unsplit bills.
      if (alreadyPaid || (orderSettled && (billNo === undefined || billNo === null))) {
        return res.status(409).json({ error: "This bill has already been paid" });
      }

      const bankAccount = await BankAccount.findOne({ id: "singleton" }).lean();
      const payeeName = (bankAccount?.accountHolderName || req.tenant?.restaurant?.name || "Restaurant").slice(0, 40);

      const paymentId = newPaymentId(orderId);
      const roundedAmount = Math.round(Number(amount) * 100) / 100;
      const amountPaise = Math.round(roundedAmount * 100);

      // Razorpay requires close_by to be at least 15 minutes out; give
      // a bill a generous 2-hour window to be paid before the QR
      // auto-closes, since a table can sit on an open bill a while.
      const closeBy = Math.floor(Date.now() / 1000) + 2 * 60 * 60;

      const notes = {
        orderId,
        billNo: billNo != null ? String(billNo) : "",
        paymentId, // our own id, so the webhook handler can find this record even if it only has the qr_code/payment_link id to go on
        payeeName,
      };

      let source = "qr";
      let razorpayRefId;
      let qrImageUrl = "";
      let qrImageContent;
      let expiresAtOut = new Date(closeBy * 1000);

      try {
        const qrCode = await razorpay.qrCode.create({
          type: "upi_qr",
          name: `Order ${orderId}${billNo ? ` Bill ${billNo}` : ""}`,
          usage: "single_use",
          fixed_amount: true,
          payment_amount: amountPaise,
          description: `${req.tenant?.restaurant?.name || "Restaurant"} — Order ${orderId}`,
          close_by: closeBy,
          notes,
        });
        razorpayRefId = qrCode.id;
        qrImageUrl = qrCode.image_url;
        qrImageContent = qrCode.image_content;
      } catch (qrErr) {
        // Razorpay answers "The requested URL was not found on the server."
        // (HTTP 404 BAD_REQUEST_ERROR) when the QR Codes product is not
        // enabled for the account / mode. Fall back to a UPI payment link,
        // which every account has and which is webhook-verified the same way.
        const status = qrErr?.statusCode || qrErr?.status;
        const desc = String(qrErr?.error?.description || qrErr?.message || "");
        const featureUnavailable = status === 404 || /not found on the server|not enabled|not available/i.test(desc);
        if (!featureUnavailable) throw qrErr;
        console.warn("Razorpay QR Codes unavailable, falling back to payment link:", desc);

        const linkPayload = {
          amount: amountPaise,
          currency: "INR",
          accept_partial: false,
          reference_id: paymentId.slice(0, 40),
          description: `${req.tenant?.restaurant?.name || "Restaurant"} — Order ${orderId}${billNo ? ` Bill ${billNo}` : ""}`,
          expire_by: closeBy,
          notes,
        };
        let link;
        try {
          link = await razorpay.paymentLink.create({ ...linkPayload, upi_link: true });
        } catch {
          link = await razorpay.paymentLink.create(linkPayload);
        }
        source = "link";
        razorpayRefId = link.id;
        qrImageContent = link.short_url;
        expiresAtOut = link.expire_by ? new Date(link.expire_by * 1000) : null;
      }

      const doc = await Payment.create({
        id: paymentId,
        orderId,
        billNo: billNo ?? null,
        amount: roundedAmount,
        razorpayQrId: razorpayRefId,
        source,
        qrImageUrl,
        qrImageContent,
        status: "PENDING",
        expiresAt: expiresAtOut,
        events: [{ event: "created", status: "PENDING", note: source === "qr" ? "UPI QR generated" : "UPI payment link generated", at: new Date() }],
        venueId: orderVenueId,
        createdBy: req.admin?.id || null,
      });

      const result = safePayment(doc);
      await logAudit(req, { action: "create", resource: "payments", targetId: paymentId, after: result });
      res.status(201).json(result);
    } catch (err) {
      console.error("POST /payments/orders", err?.error || err);
      const rzpMessage = err?.error?.description;
      if ((err?.statusCode || err?.status) === 401) {
        // Razorpay itself refused the saved keys — a settings problem, not a server fault.
        return res.status(502).json({
          error: "Razorpay rejected the saved API keys (authentication failed). A Super Admin should re-enter the Key ID and Key Secret under Bank Accounts → Online payments.",
          code: "PAYMENT_GATEWAY_AUTH_FAILED",
        });
      }
      res.status(500).json({ error: rzpMessage || safeErrorMessage(err) });
    }
  });

  // GET /payments/orders/:id — fetch a single payment record's current status
  router.get("/orders/:id", ...ordersRead, async (req, res) => {
    try {
      const local = await Payment.findOne({ id: req.params.id }).lean();
      if (!local) return res.status(404).json({ error: "Payment record not found" });
      if (!canAccessVenue(req, local.venueId)) {
        return res.status(404).json({ error: "Payment record not found" });
      }
      res.json(safePayment(local));
    } catch (err) {
      console.error("GET /payments/orders/:id", err);
      res.status(500).json({ error: safeErrorMessage(err) });
    }
  });

  // GET /payments/orders?orderId= — payment record(s) for a restaurant order
  router.get("/orders", ...ordersRead, async (req, res) => {
    try {
      const filter = { ...venueFilterFor(req) };
      const orderId = asPlainString(req.query.orderId);
      if (orderId) filter.orderId = orderId;
      const docs = await Payment.find(filter).sort({ createdAt: -1 }).limit(50).lean();
      res.json(docs.map(safePayment));
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err) });
    }
  });

  // GET /payments — list payment records for the Payments admin page.
  // Supports the same kind of filters as memos.js: date range, status,
  // and a loose search over orderId/razorpay ids.
  /* ── Payment gateway settings (this restaurant's own Razorpay account) ── */
  const superAdminOnly = (req, res, next) => {
    if (!req.admin || req.admin.roleGroup !== "Super Admin") return res.status(403).json({ error: "Insufficient permissions" });
    next();
  };

  router.get("/gateway", requireAuth, superAdminOnly, async (req, res) => {
    try {
      const d = await gateway.describe();
      const slug = req.tenant ? req.tenant.restaurant.slug : null;
      const site = (process.env.PUBLIC_API_URL || "").replace(/\/$/, "");
      res.json({ ...d, webhookPath: slug ? `/payments/webhook/${slug}` : null, webhookUrl: slug && site ? `${site}/payments/webhook/${slug}` : null });
    } catch (err) {
      res.status(500).json({ error: safeErrorMessage(err) });
    }
  });

  // Changing the payment keys can redirect every customer payment, so it is rate-limited and needs the
  // signed-in Super Admin's password again (a stolen/unattended session alone can't swap the keys).
  const gatewaySaveLimiter = buildLimiter("gateway-save", {
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many attempts. Please try again later." },
  });

  router.put("/gateway", requireAuth, superAdminOnly, gatewaySaveLimiter, async (req, res) => {
    try {
      const { keyId, keySecret, webhookSecret, currentPassword } = req.body || {};
      const bcrypt = require("bcrypt");
      const { Admin } = require("../auth/auth");
      const me = await Admin.findOne({ id: req.admin.id });
      // 403 (not 401) on purpose: a 401 would make the admin app treat this as an expired session and log out.
      if (!currentPassword || !me || !(await bcrypt.compare(String(currentPassword), me.password))) {
        return res.status(403).json({ error: "Your password is incorrect" });
      }
      await gateway.saveCredentials({ keyId, keySecret, webhookSecret, adminId: req.admin.id });
      logAudit && logAudit(req, { action: "update", resource: "paymentGateway", targetId: "gateway", after: { keyId } });
      res.json(await gateway.describe());
    } catch (err) {
      res.status(err.status || 500).json({ error: err.status ? err.message : safeErrorMessage(err) });
    }
  });

  router.get("/", ...paymentsRead, async (req, res) => {
    try {
      const filter = { ...venueFilterFor(req) };

      const status = asPlainString(req.query.status);
      if (status) filter.status = status;

      const fromDate = asPlainString(req.query.fromDate);
      const toDate = asPlainString(req.query.toDate);
      if (fromDate || toDate) {
        filter.createdAt = {};
        if (fromDate) filter.createdAt.$gte = new Date(`${fromDate}T00:00:00.000Z`);
        if (toDate) filter.createdAt.$lte = new Date(`${toDate}T23:59:59.999Z`);
      }

      const search = asPlainString(req.query.search);
      if (search) {
        const re = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
        filter.$or = [
          { orderId: re },
          { id: re },
          { razorpayQrId: re },
          { razorpayPaymentId: re },
          { referenceId: re },
          { razorpayOrderId: re },
          { vpa: re },
          { contact: re },
          { failureReason: re },
        ];
      }

      const docs = await Payment.find(filter).sort({ createdAt: -1 }).limit(500).lean();
      res.json(docs.map(safePayment));
    } catch (err) {
      console.error("GET /payments", err);
      res.status(500).json({ error: safeErrorMessage(err) });
    }
  });

  // POST /payments/import — pulls the last N days of payments straight from Razorpay (incl. failed attempts and payments
  // taken outside the app) and adds the ones this panel doesn't know yet; known ones are refreshed. Safe to run repeatedly.
  router.post("/import", ...paymentsRead, async (req, res) => {
    try {
      const razorpay = await getRazorpayClient(req);
      if (!razorpay) return res.status(503).json({ error: "Razorpay is not set up for this restaurant.", code: "PAYMENT_GATEWAY_NOT_CONFIGURED" });
      const days = Math.min(90, Math.max(1, parseInt(req.body && req.body.days, 10) || 30));
      const from = Math.floor((Date.now() - days * 864e5) / 1000), to = Math.floor(Date.now() / 1000);
      const venueId = req.admin?.roleGroup === "Super Admin" ? (asPlainString(req.query.venueId) || null) : req.admin?.venueId || null;
      let added = 0, updated = 0, scanned = 0;
      for (let skip = 0; skip < 1000; skip += 100) {
        const page = await razorpay.payments.all({ from, to, count: 100, skip });
        const items = (page && page.items) || [];
        for (const e of items) {
          scanned++;
          let local = await Payment.findOne({ razorpayPaymentId: e.id });
          const isNew = !local;
          if (!local) {
            local = new Payment({ id: newPaymentId(e.id), orderId: (e.notes && (e.notes.orderId || e.notes.order_id)) || e.order_id || "—", amount: rupees(e.amount) || 0, currency: e.currency || "INR", razorpayQrId: e.qr_code_id || e.id, source: "gateway", status: "PENDING", venueId, createdBy: "razorpay-import", events: [{ event: "imported", status: "PENDING", note: "Imported from Razorpay", at: new Date() }] });
          }
          applyPaymentEntity(local, e);
          if (e.status === "captured" || e.status === "refunded") { local.status = "PAID"; local.failureReason = null; local.confirmedAt = local.confirmedAt || (e.created_at ? new Date(e.created_at * 1000) : new Date()); }
          else if (e.status === "failed") { local.status = "FAILED"; local.failureReason = e.error_description || local.failureReason || "Payment failed"; }
          local.lastSyncedAt = new Date();
          if (isNew) local.createdAt = e.created_at ? new Date(e.created_at * 1000) : undefined;
          await local.save();
          isNew ? added++ : updated++;
        }
        if (items.length < 100) break;
      }
      emitChange && emitChange("payments", "updated", { imported: added });
      res.json({ scanned, added, updated, days });
    } catch (err) {
      console.error("POST /payments/import", err?.error || err);
      res.status(500).json({ error: err?.error?.description || safeErrorMessage(err) });
    }
  });

  // POST /payments/:id/sync — ask Razorpay for the latest truth on this payment (use when a webhook was missed).
  router.post("/:id/sync", ...paymentsRead, async (req, res) => {
    try {
      const local = await Payment.findOne({ id: req.params.id });
      if (!local || !canAccessVenue(req, local.venueId)) return res.status(404).json({ error: "Payment record not found" });
      const razorpay = await getRazorpayClient(req);
      if (!razorpay) return res.status(503).json({ error: "Razorpay is not set up for this restaurant.", code: "PAYMENT_GATEWAY_NOT_CONFIGURED" });

      let entity = null;
      if (local.razorpayPaymentId) entity = await razorpay.payments.fetch(local.razorpayPaymentId);
      else if (local.source === "qr") {
        const list = await razorpay.qrCode.fetchAllPayments(local.razorpayQrId, { count: 10 });
        const items = (list && list.items) || [];
        entity = items.find((p) => p.status === "captured") || items[0] || null;
      } else {
        const link = await razorpay.paymentLink.fetch(local.razorpayQrId);
        const p = link && link.payments && link.payments[0];
        if (p && p.payment_id) entity = await razorpay.payments.fetch(p.payment_id);
        else if (link && link.status === "expired" && local.status === "PENDING") { local.status = "FAILED"; local.failureReason = "Payment link expired before payment"; local.closeReason = "expired"; }
      }
      if (entity) {
        applyPaymentEntity(local, entity);
        if (entity.status === "captured" && local.status !== "PAID") {
          local.status = "PAID"; local.confirmedAt = local.confirmedAt || new Date(); local.failureReason = null;
          await setOrderPaymentStatus(getModel, emitChange, local.orderId, "completed");
        } else if (entity.status === "failed" && local.status === "PENDING") {
          local.status = "FAILED"; local.failureReason = entity.error_description || "Payment failed";
        }
      }
      local.lastSyncedAt = new Date();
      pushEvent(local, "synced", { note: entity ? `Razorpay says: ${entity.status}` : "No payment found at Razorpay yet" });
      await local.save();
      const result = safePayment(local);
      emitChange && emitChange("payments", "updated", result);
      res.json(result);
    } catch (err) {
      console.error("POST /payments/:id/sync", err?.error || err);
      res.status(500).json({ error: err?.error?.description || safeErrorMessage(err) });
    }
  });

  // GET /payments/:id — single payment record, for the Payment Details page
  router.get("/:id", ...paymentsRead, async (req, res) => {
    try {
      const local = await Payment.findOne({ id: req.params.id }).lean();
      if (!local) return res.status(404).json({ error: "Payment record not found" });
      if (!canAccessVenue(req, local.venueId)) {
        return res.status(404).json({ error: "Payment record not found" });
      }
      res.json(safePayment(local));
    } catch (err) {
      console.error("GET /payments/:id", err);
      res.status(500).json({ error: safeErrorMessage(err) });
    }
  });

  /**
   * POST /payments/webhook — Razorpay calls this directly. No
   * requireAuth: see file-level comment for why trust here comes from
   * the HMAC signature, not a session.
   */
  async function webhookHandler(req, res) {
    try {
      const signature = req.headers["x-razorpay-signature"];
      // Which restaurant is this for? Each restaurant registers its own webhook URL
      // in its Razorpay dashboard: /payments/webhook/<restaurant-url-name>.
      // The bare /payments/webhook belongs to LEGACY_WEBHOOK_RESTAURANT (the
      // original single-restaurant install), if configured.
      const slug = String(req.params.slug || process.env.LEGACY_WEBHOOK_RESTAURANT || "").toLowerCase();
      const restaurant = slug ? await restaurantBySlug(slug) : null;
      if (!restaurant || restaurant.status !== "active") {
        console.warn("Razorpay webhook rejected: unknown restaurant");
        return res.status(400).json({ error: "Invalid webhook signature" });
      }
      return await runInTenant(restaurant.id, async () => {
        const creds = await gateway.getCredentials({ allowEnvFallback: !!restaurant.internal });
        const RAZORPAY_WEBHOOK_SECRET = creds ? creds.webhookSecret : "";
        if (!signature || !RAZORPAY_WEBHOOK_SECRET) {
          console.warn("Razorpay webhook rejected: missing signature or webhook secret not configured");
          return res.status(400).json({ error: "Invalid webhook signature" });
        }

        // MUST be the raw bytes Razorpay actually signed — req.rawBody is
        // captured by the express.json() verify hook in server.js
        // specifically for this route. Re-serializing req.body here would
        // silently break verification for genuine, unmodified webhooks
        // (different key order/whitespace than what Razorpay hashed).
        const rawBody = req.rawBody;
        if (!rawBody) {
          console.error("Razorpay webhook rejected: raw body was not captured — check server.js's express.json verify hook");
          return res.status(400).json({ error: "Invalid webhook signature" });
        }

        const isValid = validateWebhookSignature(rawBody.toString(), signature, RAZORPAY_WEBHOOK_SECRET);
        if (!isValid) {
          console.warn("Razorpay webhook rejected: signature mismatch");
          return res.status(400).json({ error: "Invalid webhook signature" });
        }

        const { event, payload } = req.body || {};
        const eventId = req.headers["x-razorpay-event-id"] || null;

        if (event === "qr_code.credited" || event === "payment_link.paid") {
          await handleQrCredited(payload, { emitChange, getModel, logAudit, req, event, eventId });
        } else if (event === "payment.failed") {
          await handlePaymentFailed(payload, { emitChange, getModel, logAudit, req, event, eventId });
        } else if (event === "payment.captured" || event === "payment.authorized" || event === "refund.processed" || event === "refund.created") {
          await handleGatewayUpdate(payload, { emitChange, event, eventId });
        } else if (event === "qr_code.closed" || event === "payment_link.expired" || event === "payment_link.cancelled") {
          await handleQrClosed(payload, { emitChange, getModel, logAudit, req, event, eventId });
        }
        // Any other event: acknowledge and ignore — Razorpay will retry
        // on non-200, so unhandled-but-harmless events must still 200.

        res.status(200).json({ ok: true });
      });
    } catch (err) {
      console.error("POST /payments/webhook", err);
      // 500 so Razorpay re-delivers on its backoff schedule: answering 200 here meant a
      // transient DB error on a genuine "credited" event left a paid bill unpaid forever
      // with no retry. The idempotency guards in each handler (PAID/FAILED are never
      // re-processed) make a re-delivery a no-op rather than a duplicate.
      res.status(500).json({ ok: false });
    }
  }
  router.post("/webhook", webhookHandler);
  router.post("/webhook/:slug", webhookHandler);

  async function findPaymentForWebhook(payload) {
    const qrId = payload?.qr_code?.entity?.id || payload?.payment_link?.entity?.id;
    const paymentIdFromNotes =
      payload?.payment?.entity?.notes?.paymentId || payload?.payment_link?.entity?.notes?.paymentId;
    if (paymentIdFromNotes) {
      const byNote = await Payment.findOne({ id: paymentIdFromNotes });
      if (byNote) return byNote;
    }
    if (qrId) {
      const byQr = await Payment.findOne({ razorpayQrId: qrId });
      if (byQr) return byQr;
    }
    return null;
  }

  async function handleQrCredited(payload, { emitChange, getModel, logAudit, event, eventId }) {
    const local = await findPaymentForWebhook(payload);
    if (!local) {
      console.warn("credited webhook: no matching Payment record for", payload?.qr_code?.entity?.id || payload?.payment_link?.entity?.id);
      return;
    }

    // Idempotency: a duplicate/retried delivery of the same event must
    // never re-fire markOrderPaid or overwrite an already-set
    // confirmedAt/razorpayPaymentId with a later retry's values.
    if (local.status === "PAID") return;

    const paymentEntity = payload?.payment?.entity || {};
    local.status = "PAID";
    local.razorpayPaymentId = paymentEntity.id || null;
    applyPaymentEntity(local, paymentEntity);
    local.method = paymentEntity.method || "upi";
    local.failureReason = null;
    local.errorCode = local.errorSource = local.errorStep = local.errorReason = local.errorDescription = null;
    local.confirmedAt = new Date();
    pushEvent(local, event || "qr_code.credited", { eventId, status: "PAID", note: `₹${local.amount} received${local.vpa ? ` from ${local.vpa}` : ""}` });
    await local.save();

    const result = safePayment(local);
    emitChange && emitChange("payments", "updated", result);
    await setOrderPaymentStatus(getModel, emitChange, local.orderId, "completed");
    // Gateway-verified payment ends the customer's visit — expire their session.
    if (expireCustomerSessionsForOrder) await expireCustomerSessionsForOrder(local.orderId, "payment-verified");
    await logAudit(
      { admin: { id: "razorpay-webhook" } },
      { action: "update", resource: "payments", targetId: local.id, after: result }
    );
  }

  async function handlePaymentFailed(payload, { emitChange, getModel, logAudit, event, eventId }) {
    const local = await findPaymentForWebhook(payload);
    if (!local) return; // not every payment.failed event is for a QR payment of ours

    if (local.status === "PAID" || local.status === "FAILED") return; // idempotent — never downgrade a PAID record, never double-log a FAILED one

    const paymentEntity = payload?.payment?.entity || {};
    local.status = "FAILED";
    applyPaymentEntity(local, paymentEntity);
    local.failureReason =
      paymentEntity.error_description ||
      (paymentEntity.error_source ? `${paymentEntity.error_source} error` : null) ||
      "Payment failed";
    pushEvent(local, event || "payment.failed", { eventId, status: "FAILED", note: local.failureReason });
    await local.save();

    const result = safePayment(local);
    emitChange && emitChange("payments", "updated", result);
    await logAudit(
      { admin: { id: "razorpay-webhook" } },
      { action: "update", resource: "payments", targetId: local.id, after: result }
    );
  }

  // payment.captured / authorized / refund.* — keeps fee, refund and reference details current without changing PAID / FAILED.
  async function handleGatewayUpdate(payload, { emitChange, event, eventId }) {
    const local = await findPaymentForWebhook(payload);
    if (!local) return;
    const entity = payload?.payment?.entity || null;
    if (entity) applyPaymentEntity(local, entity);
    const refund = payload?.refund?.entity;
    const note = refund ? `Refund ${refund.status || ""} ₹${rupees(refund.amount)}` : null;
    if (!pushEvent(local, event, { eventId, note })) return;
    await local.save();
    emitChange && emitChange("payments", "updated", safePayment(local));
  }

  async function handleQrClosed(payload, { emitChange, logAudit, event, eventId }) {
    const qrId = payload?.qr_code?.entity?.id || payload?.payment_link?.entity?.id;
    if (!qrId) return;
    const local = await Payment.findOne({ razorpayQrId: qrId });
    if (!local) return;

    // A QR that closes with reason "paid" already got its qr_code.credited
    // event — nothing further to do. Only an unpaid closure (expired,
    // manually closed) needs marking as failed, and only if it's still
    // sitting PENDING.
    if (local.status !== "PENDING") return;

    const closeReason = payload?.qr_code?.entity?.close_reason || (payload?.payment_link?.entity?.status === "expired" ? "expired" : null);
    if (closeReason === "paid") return;

    local.status = "FAILED";
    local.failureReason = closeReason === "expired" ? "QR code expired before payment" : "QR code closed before payment";
    local.closeReason = closeReason || "closed";
    pushEvent(local, event || "qr_code.closed", { eventId, status: "FAILED", note: local.failureReason });
    await local.save();

    const result = safePayment(local);
    emitChange && emitChange("payments", "updated", result);
    await logAudit(
      { admin: { id: "razorpay-webhook" } },
      { action: "update", resource: "payments", targetId: local.id, after: result }
    );
  }

  return router;
}

module.exports = { buildRouter, Payment, safePayment, getRazorpayClient };
