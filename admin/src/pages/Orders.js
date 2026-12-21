/**
 * Orders.js  —  Dishky Admin Panel
 * Orders management page
 * Testing Branch MongoDB
 */

import { QRCodeSVG } from "qrcode.react";
import React, { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";


import { exportToExcel } from "../utils/excelUtils";
import api from "../api";
import socket from "../socket";
import { CustomDatePicker } from "../components/CustomDatePicker";
import { TimeRangeGroup } from "../components/FilterBar";
import CustomDropdown from "../components/CustomDropdown";
import "../components/CustomDropdown.css";
import usePopupAnimation, { MODAL_ANIM_EXIT_DURATION } from "../hooks/usePopupAnimation";

import closeIcon from "../icon/close-icon.png";
import { formatDisplayDate } from "../App";
import { formatIndianTime } from "../App";
import { fmtDateTime } from "../utils/dateUtils";
import { allowTextInput } from "../App";
import useInfiniteScroll from "../components/useInfiniteScroll";
import { useToast } from "../useToast";
import InfiniteScrollLoader, { InfiniteScrollOverlay } from "../components/InfiniteScrollLoader";
import Button3D from "../components/Button3D";
import CollapseSection from "../components/CollapseSection";
import { useAuth } from "../context/AuthContext";
import { printBill as sendBillToPrinter, printKot as sendKotToPrinter } from "../printUtils";

import "./Orders.css";
import "./ModalCSS.css";
import "../Common.css";

import PageBack from "../components/PageBack";
import { StatusBadge, PaymentBadge, statusSlug, shortOrderId, rupees, isDineInOrder, dishProgress } from "./orderUi";

const EMPTY_ARR = []; // stable fallback, so `x || EMPTY_ARR` keeps the same identity between renders (hook dependencies)
const SEVEN_MIN = 7 * 60 * 1000;
const ONE_MIN = 60 * 1000;
const DATE_STORAGE_KEY = "orders_date_filter";

/**
 * computeBillTotal — the ONE place GST + round-off math happens for an
 * order/bill amount. Every other total shown anywhere (preview modal,
 * edit modal, printed receipt, UPI QR amount, split-by-bill, split-by-
 * amount) is derived from this, instead of each place re-implementing
 * the same subtotal→discount→GST→round formula slightly differently.
 *
 * That used to be exactly the failure mode this consolidates away: this
 * formula was duplicated across four separate spots in this file
 * (BillLayout's `totals`/`billGroups` memos, `computeGSTFromSubtotal`,
 * and buildPrinterOrder's own inline fallback), which is precisely the
 * kind of drift that can make the QR amount, the printed receipt, and
 * the on-screen total each round slightly differently — as far as a
 * customer or a payment reconciliation is concerned, an amount
 * mismatch between what's shown, what's printed, and what's in the QR
 * is a real integrity problem, not just a cosmetic one.
 *
 * Rounding rule: standard "round half up to the nearest rupee" via
 * Math.round(), applied ONCE, to the final GST-inclusive total — never
 * to the subtotal or the individual GST components, which stay as
 * exact 2-decimal amounts so CGST/SGST always sum to exactly
 * half the tax each and the breakdown shown to the customer adds up.
 *
 * @param {number} subTotal - sum of active (non-cancelled) item prices, already in rupees
 * @param {number} [discountPercent=0] - 0-100
 * @returns {{ subTotal:number, discountPercent:number, discountAmount:number, taxableAmount:number, cgst:number, sgst:number, total:number }}
 */
function computeBillTotal(subTotal, discountPercent = 0) {
  const pct = Math.max(0, Math.min(100, Number(discountPercent) || 0));
  const discountAmount = +(subTotal * (pct / 100)).toFixed(2);
  const taxableAmount = +(subTotal - discountAmount).toFixed(2);
  const cgst = +(taxableAmount * 0.025).toFixed(2);
  const sgst = +(taxableAmount * 0.025).toFixed(2);
  const total = Math.round(taxableAmount + cgst + sgst);
  return { subTotal: +subTotal.toFixed(2), discountPercent: pct, discountAmount, taxableAmount, cgst, sgst, total };
}

const formatDuration = (ms) => {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}m ${seconds}s`;
};

const persistOrder = async (order, refresh) => {
  try {
    await api.put(`/orders/${order.id}`, order);
    refresh && refresh();
  } catch (err) {
    console.error("Failed to persist order", err);
  }
};

const persistOrderEverywhere = async (updatedOrder) => {
  // Update global orders (always valid)
  try {
    await api.put(`/orders/${updatedOrder.id}`, updatedOrder);
  } catch (err) {
    console.error("persistOrderEverywhere: failed to save order", err);
    throw err;
  }

  // If no userId → STOP (TAKE AWAY / guest orders)
  if (!updatedOrder.userId) {
    console.warn("Order has no userId, skipping user sync");
    return;
  }

  // Fetch user safely
  let user;
  try {
    const userRes = await api.get(`/users/${updatedOrder.userId}`);
    user = userRes.data;
  } catch {
    console.warn("User not found, skipping user sync");
    return;
  }

  if (!Array.isArray(user.orders)) return;

  // Update embedded order
  const updatedUser = {
    ...user,
    orders: user.orders.map(o =>
      o.id === updatedOrder.id ? updatedOrder : o
    )
  };

  try {
    await api.put(`/users/${user.id}`, updatedUser);
  } catch (err) {
    // The order itself already saved successfully above — this is just
    // the denormalized copy embedded in the user record falling out of
    // sync, which is non-fatal, so we log but don't re-throw.
    console.warn("persistOrderEverywhere: order saved, but user-record sync failed", err);
  }
};

const getCreatedTime = (order) => {
  if (order.createdAt) {
    const t = new Date(order.createdAt).getTime();
    return isNaN(t) ? Date.now() : t;
  }

  if (order.date) {
    const t = new Date(order.date).getTime();
    return isNaN(t) ? Date.now() : t;
  }

  return Date.now();
};

const normalizeStatus = (status = "") =>
  status.toLowerCase().trim();

// Payment status is stored as "pending" | "completed" on the order itself
// (see server.js POST /orders + payments.js markOrderPaid). Anything else
// unrecognized falls back to "pending" rather than rendering blank.
const normalizePaymentStatus = (order) => {
  const s = (order?.paymentStatus || "pending").toLowerCase().trim();
  return s === "completed" ? "completed" : "pending";
};

// The possible states of a Razorpay-verified UPI payment record (PAID /
// PENDING / FAILED, or NONE when no QR was generated yet). Status only ever
// changes via Razorpay's webhook (see payments.js). Used by the Payment
// Status modal.
const PAYMENT_OUTCOME_INFO = {
  PAID: {
    title: "Payment Completed",
    message: "Payment verified by Razorpay — received successfully.",
    tone: "success"
  },
  PENDING: {
    title: "Awaiting Payment",
    message: "Waiting for the customer to scan the QR and complete payment.",
    tone: "pending"
  },
  FAILED: {
    title: "Payment Failed",
    message: "The payment did not go through — see the reason below.",
    tone: "failed"
  },
  NONE: {
    title: "No Payment Attempted",
    message: "No payment QR has been generated for this order yet.",
    tone: "pending"
  }
};

const STATUS_ORDER = {
  placed: 1,
  preparing: 2,
  "service pickup": 3,
  completed: 4
};

// Any status not in STATUS_ORDER (e.g. "cancelled") falls back to this rank
// instead of undefined, which previously made the sort comparator return
// NaN and break sort stability/order.
const statusRank = (status) => STATUS_ORDER[normalizeStatus(status)] ?? 99;

const resolveQty = (item) =>
  Number(item.qty ?? item.quantity ?? 0);

const resolveUnitPrice = (item) =>
  item.price != null
    ? Number(item.price)
    : resolveQty(item) > 0
      ? Number(item.totalPrice || 0) / resolveQty(item)
      : 0;

const PAYMENT_POLL_MS = 4000;
/**
 * UpiQrSection — generates a real, gateway-verified UPI QR (via
 * Razorpay's QR Code API — see server/payments.js) for the current
 * bill amount. Unlike the previous plain-upi-deep-link design, this
 * QR is Razorpay-hosted and Razorpay notifies us the instant it's
 * paid via webhook — there is no "Mark as Paid" button any more.
 * Polling (PAYMENT_POLL_MS) is just a UX safety net in case the
 * webhook is ever delayed reaching the server; the webhook itself is
 * what actually marks a payment PAID.
 */
const UpiQrSection = React.memo(({ orderId, billNo, amount, onPaid }) => {
  const [payment, setPayment] = useState(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const hasFiredOnPaidRef = useRef(false); // onPaid must fire exactly once per order
  const lastCreatedRef = useRef(null); // { orderId, billNo, rounded amount } for the last record actually created

  // Round to 2 decimals once so downstream float noise (e.g. a parent
  // re-render recomputing totals via slightly different summation
  // order) can't be mistaken for a real amount change and trigger a
  // spurious re-create of the QR.
  const roundedAmount = Math.round(Number(amount) * 100) / 100;

  // Create the Razorpay QR for this bill amount. Guarded against both
  // (a) unchanged (orderId, billNo, amount) not re-creating a record,
  // and (b) a burst of renders before the first POST resolves — the
  // ref is set synchronously before the await, not after, so an
  // in-flight request is never duplicated even if the effect re-fires
  // several times in a row.
  useEffect(() => {
    if (!(roundedAmount > 0)) return undefined;

    const requestKey = `${orderId}|${billNo ?? ""}|${roundedAmount}`;
    if (lastCreatedRef.current === requestKey) return undefined;
    lastCreatedRef.current = requestKey;

    let cancelled = false;

    const createPaymentRecord = async () => {
      setCreating(true);
      setError("");
      try {
        const res = await api.post("/payments/orders", {
          orderId,
          billNo: billNo ?? null,
          amount: roundedAmount,
        });
        if (!cancelled) setPayment(res.data);
      } catch (err) {
        console.error("Failed to generate UPI payment QR", err);
        if (!cancelled) {
          setError(err?.response?.data?.error || "Could not generate payment QR");
          lastCreatedRef.current = null; // allow a genuine retry after a failure
        }
      } finally {
        if (!cancelled) setCreating(false);
      }
    };

    createPaymentRecord();
    return () => { cancelled = true; };
  }, [orderId, billNo, roundedAmount]);

  // Poll for status while PENDING — a safety net alongside the
  // webhook, in case webhook delivery to this server is ever delayed.
  // Stops as soon as the record leaves PENDING (PAID or FAILED) or
  // this section unmounts (e.g. the preview modal closes).
  useEffect(() => {
    if (!payment?.id || payment.status !== "PENDING") return undefined;

    let cancelled = false;
    const interval = setInterval(async () => {
      try {
        const res = await api.get(`/payments/orders/${payment.id}`);
        if (!cancelled) setPayment(res.data);
      } catch {
        // A transient poll failure isn't worth surfacing to the
        // cashier — the webhook path is still the real source of
        // truth, and the next poll (or a page refresh) will recover.
      }
    }, PAYMENT_POLL_MS);

    return () => { cancelled = true; clearInterval(interval); };
  }, [payment?.id, payment?.status]);

  // Notify the parent page exactly once when this order's payment
  // resolves to PAID — the Orders page uses this to auto-open the
  // Payment Status modal.
  useEffect(() => {
    if (payment?.status === "PAID" && !hasFiredOnPaidRef.current) {
      hasFiredOnPaidRef.current = true;
      onPaid && onPaid();
    }
  }, [payment?.status, onPaid]);

  if (payment?.status === "PAID") {
    return (
      <div className="bill-qr-section bill-qr-outcome bill-qr-success">
        <div className="bill-qr-outcome-title">Payment Received ✅</div>
        <div className="bill-qr-amount">₹{Math.round(Number(amount))}</div>
        {payment.method && (
          <div className="bill-qr-status">via {payment.method.toUpperCase()}{payment.vpa ? ` — ${payment.vpa}` : ""}</div>
        )}
      </div>
    );
  }

  if (payment?.status === "FAILED") {
    return (
      <div className="bill-qr-section bill-qr-outcome bill-qr-failed">
        <div className="bill-qr-outcome-title">Payment Failed ❌</div>
        <div className="bill-qr-error">{payment.failureReason || "The payment did not go through."}</div>
        <Button3D
          className="bill-qr-confirm-btn"
          onClick={() => { lastCreatedRef.current = null; setPayment(null); }}
        >
          Generate New QR
        </Button3D>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bill-qr-section">
        <div className="bill-qr-title">Scan To Pay via UPI</div>
        <div className="bill-qr-error">{error}</div>
      </div>
    );
  }

  if (creating || !(payment?.qrImageUrl || payment?.qrImageContent)) {
    return (
      <div className="bill-qr-section">
        <div className="bill-qr-title">Scan To Pay via UPI</div>
        <div className="bill-qr-loading">Generating payment QR…</div>
      </div>
    );
  }

  return (
    <div className="bill-qr-section">
      <div className="bill-qr-title">Scan To Pay via UPI</div>
      {payment.qrImageUrl ? (
        <img src={payment.qrImageUrl} alt="UPI QR code" className="bill-qr-image" width={180} height={180} />
      ) : (
        <QRCodeSVG value={payment.qrImageContent} size={180} className="bill-qr-image" />
      )}
      <div className="bill-qr-amount">₹{Math.round(Number(amount))}</div>
      <div className="bill-qr-status">Waiting for payment…</div>
    </div>
  );
});

/**
 * PaymentStatusModal — shows a Razorpay-verified UPI payment record's
 * current status for an order, with full details, in a shared
 * modal-overlay/admin-modal. Three real states: PENDING (QR generated,
 * not yet paid), PAID (Razorpay webhook confirmed payment.captured —
 * see UpiQrSection / payments.js), and FAILED (Razorpay reported the
 * payment failed, or the QR closed/expired unpaid).
 */
const PaymentStatusModal = ({ order, isClosing, onClose }) => {
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");

  useEffect(() => {
    if (!order) return;
    let cancelled = false;
    setLoading(true);
    setFetchError("");

    (async () => {
      try {
        const res = await api.get(`/payments/orders`, { params: { orderId: order.id } });
        if (!cancelled) {
          const docs = Array.isArray(res.data) ? res.data : [];
          // Prefer an actually-PAID document over merely "most recent" —
          // a stray/duplicate QR record can end up created after the
          // real successful one (e.g. a receipt reprinted before the
          // buildPrinterOrder fix that stopped doing this), leaving a
          // never-paid PENDING or FAILED record with a LATER createdAt
          // than the payment that actually went through. Showing "most
          // recent" unconditionally would then report an already-paid
          // order as still pending/failed. The order's own
          // paymentStatus (set once via setOrderPaymentStatus in the
          // webhook handler, see payments.js) is the true source of
          // truth — find the PAID doc to show its details if the order
          // is marked completed; otherwise fall back to the most
          // recent attempt.
          const paidDoc = docs.find(d => d.status === "PAID");
          const mostRecent = docs[0] || null;
          setPayment(
            normalizePaymentStatus(order) === "completed"
              ? (paidDoc || mostRecent)
              : mostRecent
          );
        }
      } catch (err) {
        console.error("Failed to fetch payment status", err);
        if (!cancelled) setFetchError("Could not load payment status.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [order]);

  if (!order) return null;

  // Same authoritative-order-status override for the outcome card itself:
  // if the order is genuinely marked completed, never show anything other
  // than the success card, even if the payment doc we ended up with
  // (paidDoc might not exist if it was never fetched) says otherwise.
  const info = normalizePaymentStatus(order) === "completed"
    ? PAYMENT_OUTCOME_INFO.PAID
    : (PAYMENT_OUTCOME_INFO[payment?.status] || PAYMENT_OUTCOME_INFO.NONE);

  const formatDateTime = (iso) => fmtDateTime(iso);

  return (
    <div className={`modal-overlay ${isClosing ? "modal-anim-out" : "modal-anim-in"}`}>
      <div className={`admin-modal payment-status-modal ${isClosing ? "modal-anim-out" : "modal-anim-in"}`} onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h3>Payment Status — Order {order.id}</h3>
          <Button3D variant="cancel" iconOnly onClick={onClose}>
            <img src={closeIcon} alt="Close" />
          </Button3D>
        </div>

        <div className="admin-modal-body">
          {loading ? (
            <div className="payment-status-loading">Checking payment status…</div>
          ) : fetchError ? (
            <div className="payment-status-outcome payment-status-failed">
              <div className="payment-status-outcome-title">{fetchError}</div>
            </div>
          ) : (
            <>
              <div className={`payment-status-outcome payment-status-${info.tone}`}>
                <div className="payment-status-outcome-title">{info.title}</div>
                <p className="payment-status-outcome-message">{info.message}</p>
              </div>

              {payment && (
                <div className="payment-status-details">
                  <div className="payment-status-detail-row">
                    <span>Amount</span>
                    <span>₹{Math.round(Number(payment.amount))}</span>
                  </div>
                  <div className="payment-status-detail-row">
                    <span>Payment ID</span>
                    <span className="payment-status-detail-mono">{payment.id}</span>
                  </div>
                  {payment.razorpayPaymentId && (
                    <div className="payment-status-detail-row">
                      <span>Razorpay Payment ID</span>
                      <span className="payment-status-detail-mono">{payment.razorpayPaymentId}</span>
                    </div>
                  )}
                  {payment.method && (
                    <div className="payment-status-detail-row">
                      <span>Method</span>
                      <span>{payment.method.toUpperCase()}</span>
                    </div>
                  )}
                  {payment.vpa && (
                    <div className="payment-status-detail-row">
                      <span>Payer UPI ID</span>
                      <span className="payment-status-detail-mono">{payment.vpa}</span>
                    </div>
                  )}
                  {payment.status === "FAILED" && payment.failureReason && (
                    <div className="payment-status-detail-row">
                      <span>Failure Reason</span>
                      <span>{payment.failureReason}</span>
                    </div>
                  )}
                  {payment.confirmedAt && (
                    <div className="payment-status-detail-row">
                      <span>Confirmed At</span>
                      <span>{formatDateTime(payment.confirmedAt)}</span>
                    </div>
                  )}
                  {payment.billNo != null && (
                    <div className="payment-status-detail-row">
                      <span>Bill No.</span>
                      <span>{payment.billNo}</span>
                    </div>
                  )}
                  <div className="payment-status-detail-row">
                    <span>Initiated</span>
                    <span>{formatDateTime(payment.createdAt)}</span>
                  </div>
                  <div className="payment-status-detail-row">
                    <span>Last Updated</span>
                    <span>{formatDateTime(payment.updatedAt)}</span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="admin-modal-footer">
          <Button3D variant="cancel" onClick={onClose}>Close</Button3D>
        </div>
      </div>
    </div>
  );
};

const BillLayout = React.memo(({
  order,
  editable,
  onQtyChange,
  onBillAssign,
  onClose,
  splitPeople,
  setSplitPeople,
  splitBills,
  setSplitBills,
  applySplitAmount,
  applySplitBill,
  onPaid
}) => {
  const { subscription } = useAuth();
  const totals = useMemo(() => {
    // Cancelled items are excluded from the bill entirely (not just relying
    // on totalPrice already being 0) — this is what the QR/preview amount
    // and the printed receipt total are ultimately derived from.
    const activeItems = order.items.filter(i => normalizeStatus(i.status) !== "cancelled");
    const subTotal = activeItems.reduce(
      (sum, i) => sum + Number(i.totalPrice || 0),
      0
    );
    return computeBillTotal(subTotal, order.discount?.percent);
  }, [order.items, order.discount]);

  const billGroups = useMemo(() => {
    if (order.splitType !== "bill" || !order.splitBillCount) return null;

    const billCount = Number(order.splitBillCount);
    const discountPercent = order.discount?.percent;

    const groups = Array.from({ length: billCount }, (_, i) => {
      const billNo = i + 1;
      const items = order.items.filter(
        it => Number(it.billAssignment) === billNo && normalizeStatus(it.status) !== "cancelled"
      );
      const subTotal = +items.reduce((sum, it) => sum + Number(it.totalPrice || 0), 0).toFixed(2);
      const { total } = computeBillTotal(subTotal, discountPercent);
      return { billNo, itemCount: items.length, subTotal, total };
    });

    const unassignedCount = order.items.filter(
      it => !it.billAssignment && normalizeStatus(it.status) !== "cancelled"
    ).length;
    return { groups, unassignedCount };
  }, [order.splitType, order.splitBillCount, order.items, order.discount]);

  const finalAmount =
    order.splitType === "amount"
      ? order.splitDetails?.perHead
      : order.splitType === "bill"
        ? billGroups?.groups?.[0]?.total
        : totals.total;

  const finalBillNo = order.splitType === "bill" ? billGroups?.groups?.[0]?.billNo ?? null : null;

  return (
    <div className="bill-receipt">
      <div className="bill-header">
        <Button3D variant="cancel" iconOnly style={{ position: "absolute", right: 0 }}
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}><img src={closeIcon} alt="" /></Button3D>
        <h3>{subscription?.restaurant?.name || "Restaurant"}</h3>
        <hr />
        <p>Name : {order.userName}</p>
        <p>Order : {order.id}</p>
        <p>Date  : {formatDisplayDate(order.date)}</p>
        <p>
          Time  : {formatIndianTime(order.date, order.time)}
        </p>
        <hr />
      </div>

      <div className="bill-table">
        <div className="bill-row head">
          <span>ITEM</span>
          <span>QTY</span>
          <span>TOTAL</span>
        </div>

        {order.items.map((item, idx) => {
          const showBillPicker = editable && order.splitType === "bill" && order.splitBillCount > 0;
          const rowClass = [
            "bill-row",
            editable && "bill-row--editable",
            showBillPicker && "bill-row--split"
          ].filter(Boolean).join(" ");

          return (
            <div key={idx} className={rowClass}>
              <span>{item.dishName}</span>

              {editable ? (
                <>
                  <input
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={(e) =>
                      onQtyChange(idx, {
                        quantity: e.target.value,
                        price: resolveUnitPrice(item)
                      })
                    }
                  />

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={resolveUnitPrice(item)}
                    onChange={(e) =>
                      onQtyChange(idx, {
                        quantity: item.quantity,
                        price: Number(e.target.value)
                      })
                    }
                  />
                </>
              ) : (
                <span>{item.quantity}</span>
              )}

              <span>₹{item.totalPrice}</span>

              {showBillPicker && (
                <select
                  className={`bill-assign-select ${!item.billAssignment ? "bill-assign-select--empty" : ""}`}
                  value={item.billAssignment || ""}
                  onChange={(e) => onBillAssign(idx, e.target.value ? Number(e.target.value) : null)}
                  title="Assign this dish to a bill"
                >
                  <option value="">Unassigned</option>
                  {Array.from({ length: Number(order.splitBillCount) }, (_, i) => i + 1).map(billNo => (
                    <option key={billNo} value={billNo}>Bill {billNo}</option>
                  ))}
                </select>
              )}
            </div>
          );
        })}
      </div>

      <hr />

      <div className="bill-summary">
        {order.splitType === "amount" && (
          <div className="bill-split-info">
            Split: {order.splitDetails?.customers} people <br />
            Per Head: ₹{order.splitDetails?.perHead}
          </div>
        )}

        {order.splitType === "bill" && billGroups && (
          <div className="bill-split-info">
            {billGroups.groups.map(g => (
              <div key={g.billNo}>
                Bill {g.billNo}: {g.itemCount} item{g.itemCount === 1 ? "" : "s"} — ₹{g.total}
              </div>
            ))}
            {billGroups.unassignedCount > 0 && (
              <div className="bill-split-warning">
                ⚠ {billGroups.unassignedCount} item{billGroups.unassignedCount === 1 ? "" : "s"} not yet assigned to a bill
              </div>
            )}
          </div>
        )}
        <div><span>Subtotal</span><span>₹{totals.subTotal}</span></div>
        {totals.discountPercent > 0 && (
          <div className="bill-discount-row">
            <span>Discount ({totals.discountPercent}%){order.discount?.reason ? ` — ${order.discount.reason}` : ""}</span>
            <span>−₹{totals.discountAmount}</span>
          </div>
        )}
        <div><span>CGST @2.5%</span><span>₹{totals.cgst}</span></div>
        <div><span>SGST @2.5%</span><span>₹{totals.sgst}</span></div>
        <div className="total">
          <span>TOTAL</span>
          <span>₹{totals.total}</span>
        </div>
      </div>

      {editable && (
        <div className="bill-split-actions">

          {/* SPLIT BY PEOPLE */}
          <div className="split-box">
            <input
              type="number"
              placeholder="No. of people"
              value={splitPeople}
              onChange={(e) => setSplitPeople(e.target.value)}
            />
            <Button3D iconOnly onClick={applySplitAmount}>Split Amount</Button3D>
          </div>

          {/* SPLIT BY BILL */}
          <div className="split-box">
            <input
              type="number"
              placeholder="No. of bills"
              value={splitBills}
              onChange={(e) => setSplitBills(e.target.value)}
            />
            <Button3D iconOnly onClick={applySplitBill}>Split Bill</Button3D>
          </div>

        </div>
      )}

      {/* QR only shows on the Preview modal and printed receipt — not the
          Edit modal, since the bill amount can still change there — and
          never once the order's payment is already marked completed,
          since there's nothing left to collect. */}
      {!editable && (
        normalizePaymentStatus(order) === "completed" ? (
          <div className="bill-qr-section bill-qr-outcome bill-qr-success">
            <div className="bill-qr-outcome-title">Payment Received ✅</div>
            <div className="bill-qr-amount">₹{Math.round(Number(finalAmount))}</div>
          </div>
        ) : (
          <UpiQrSection orderId={order.id} billNo={finalBillNo} amount={finalAmount} onPaid={onPaid} />
        )
      )}
    </div>
  );
});

const ItemTimer = React.memo(({ item, order }) => {
  const [, setTick] = useState(0);

  const isDone =
    item.status === "completed" ||
    item.status === "service pickup";

  useEffect(() => {
    if (isDone) return;
    const interval = setInterval(() => setTick(t => t + 1), 5000);
    return () => clearInterval(interval);
  }, [isDone]);

  if (isDone) return <span className="ord-muted">—</span>;
  if (item.pickupStatus) return null; // handled by pickupStatus block above

  const start = item.createdAt
    ? new Date(item.createdAt).getTime()
    : getCreatedTime(order);

  if (isNaN(start)) return <span className="ord-muted">—</span>;

  const elapsed = Date.now() - start;

  // Icon + words + colour: lateness is never shown by colour alone.
  if (elapsed <= SEVEN_MIN) {
    return (
      <span className="ord-timer ord-timer--ok" title="Time left to serve this dish on time">
        <i aria-hidden="true">◷</i>{formatDuration(SEVEN_MIN - elapsed)} left
      </span>
    );
  }
  return (
    <span className="ord-timer ord-timer--late" title="This dish has taken longer than the 7-minute target">
      <i aria-hidden="true">⚠</i>{formatDuration(elapsed - SEVEN_MIN)} late
    </span>
  );
});


/**
 * OrderActionsMenu — the Orders table row's actions menu: a centered dimmed-backdrop popup (same look as the
 * CustomDropdown popups elsewhere in the admin panel), portal-rendered to document.body. Real buttons, so it works
 * with the keyboard: it takes focus when opened, Esc or a click on the backdrop closes it, and an action that is
 * unavailable says why instead of just fading out.
 */
const OrderActionsMenu = ({ title, items, onClose }) => {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") closeRef.current(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const first = document.querySelector(".ord-menu .ord-menu-item:not(:disabled)");
    if (first) first.focus();
  }, []);

  return createPortal(
    <div className="cdd-overlay" onMouseDown={() => closeRef.current()}>
      <div
        className="cdd-popup ord-menu"
        role="dialog"
        aria-modal="true"
        aria-label={title || "Order actions"}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {title && <div className="cdd-popup-title">{title}</div>}
        <div className="cdd-options" role="menu">
          {items.map((item, i) => (
            <button
              key={i}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              className={["cdd-option", "ord-menu-item", item.danger ? "cdd-option-danger" : ""].filter(Boolean).join(" ")}
              onClick={() => {
                if (item.disabled) return;
                onClose();
                item.onClick();
              }}
            >
              <span>{item.label}</span>
              {item.disabled && item.note ? <small>{item.note}</small> : null}
            </button>
          ))}
        </div>
        <button type="button" className="cdd-close-btn" onClick={onClose}>
          Close
        </button>
      </div>
    </div>,
    document.body
  );
};


const timeAgo = (ms) => {
  if (!Number.isFinite(ms) || ms < 0) return "";
  const m = Math.floor(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} h ${m % 60} min ago` : "";
};

const dishNames = (items, status) =>
  items
    .filter((i) => normalizeStatus(i.status) === status)
    .map((i) => {
      const q = Number(i.qty ?? i.quantity ?? 1) || 1;
      return q > 1 ? `${i.dishName} ×${q}` : i.dishName;
    });

const NameList = ({ names }) => {
  const shown = names.slice(0, 3).join(", ");
  return <>{shown}{names.length > 3 ? ` +${names.length - 3} more` : ""}</>;
};

/**
 * OrderRow — one order as a card: WHERE it is (table / take away, customer, time), HOW FAR it is (status, dishes ready,
 * what is still pending) and WHAT TO DO next (the total, payment, one obvious button, the rest under "More").
 * The dishes open underneath with the same per-dish actions as before.
 */
const OrderRow = React.memo(({
  order,
  isActive,
  onToggle,
  onPickup,
  onCancelItem,
  onOptionsClick,
  navigate,
  orderStatus,
  setAdminData,
  toast,
  isMenuOpen,
  onMenuAction,
  orderRefs,
  nowMs,
  kitchenManual
}) => {
  const isPaymentCompleted = normalizePaymentStatus(order) === "completed";
  const isOrderCancelled = normalizeStatus(order.status) === "cancelled";
  const isOpenOrder = orderStatus !== "completed" && orderStatus !== "cancelled";
  const progress = dishProgress(order.items);
  const itemsId = `order-items-${order.id}`;
  const whyLocked = isOrderCancelled ? "Order is cancelled" : isPaymentCompleted ? "Order is already paid" : "";
  const dine = isDineInOrder(order);
  const hasTable = order.tableNo != null && order.tableNo !== "";
  const createdMs = getCreatedTime(order);
  const ago = isOpenOrder ? timeAgo(nowMs - createdMs) : "";

  const cooking = dishNames(order.items, "preparing");
  const notStarted = dishNames(order.items, "placed");
  const readyNames = dishNames(order.items, "service pickup");

  // the one thing most likely to be done next with this order
  const primary = isOrderCancelled
    ? { label: "View details", run: () => navigate(`/orders/${order.id}`) }
    : !isPaymentCompleted
      ? { label: "Collect payment", run: () => onMenuAction("paymentStatus", order) }
      : { label: "Print bill", run: () => onMenuAction("print", order) };

  const togglePriority = async (e) => {
    e.stopPropagation();
    const previousOrder = order;
    const updatedOrder = { ...order, priority: !order.priority };

    // 1. INSTANT UI UPDATE
    setAdminData(prev => ({
      ...prev,
      orders: prev.orders.map(o => (o.id === order.id ? updatedOrder : o))
    }));

    // 2. BACKEND UPDATE
    try {
      await persistOrderEverywhere(updatedOrder);
    } catch (err) {
      toast.error("Failed to update priority");
      console.error("Failed to update priority", err);
      // Roll back the optimistic flip so the star never disagrees with what the server saved.
      setAdminData(prev => ({
        ...prev,
        orders: prev.orders.map(o => (o.id === order.id ? previousOrder : o))
      }));
    }
  };

  return (
    <article
      ref={(el) => { if (el) orderRefs.current[order.id] = el; else delete orderRefs.current[order.id]; }}
      className={`ord-card ord-card--${statusSlug(orderStatus)}${order.priority && isOpenOrder ? " is-priority" : ""}${isActive ? " is-open" : ""}`}
      aria-label={`Order ${shortOrderId(order.id)}, ${dine ? (hasTable ? `table ${order.tableNo}` : "dine in") : "take away"}`}
    >
      <div
        className="ord-card-main"
        onClick={(e) => {
          if (e.target.closest("button, a, input")) return;
          onToggle(order.id);
        }}
      >
        {/* WHERE */}
        <div className="ord-zone ord-zone--where">
          <span className={`ord-where ${dine ? "is-dine" : "is-take"}`}>
            {dine ? (hasTable ? `Table ${order.tableNo}` : "Dine in") : "Take away"}
          </span>
          <div className="ord-idline">
            <button type="button" className="ord-id-link" title="Open order details" onClick={(e) => { e.stopPropagation(); navigate(`/orders/${order.id}`); }}>
              Order #{shortOrderId(order.id)}
            </button>
          </div>
          <div className="ord-meta">
            {order.userName ? <span>{order.userName}</span> : null}
            {order.attenderName ? <span>Waiter: {order.attenderName}</span> : null}
            <span>{formatIndianTime(order.date, order.time)}{ago ? ` · ${ago}` : ""}</span>
          </div>
        </div>

        {/* HOW FAR */}
        <div className="ord-zone ord-zone--progress">
          <div className="ord-badge-row">
            <StatusBadge status={orderStatus} />
            {isOpenOrder ? (
              <button
                type="button"
                className={`ord-star${order.priority ? " on" : ""}`}
                aria-pressed={!!order.priority}
                aria-label={order.priority ? `Remove priority from order ${order.id}` : `Mark order ${order.id} as priority`}
                title={order.priority ? "Priority order — click to remove" : "Mark as priority (shown first)"}
                onClick={togglePriority}
              >
                <span aria-hidden="true">★</span>
                <span className="ord-star-text">{order.priority ? "Priority" : "Prioritise"}</span>
              </button>
            ) : null}
          </div>

          {isOrderCancelled ? (
            <p className="ord-pending">Cancelled{order.cancelReason ? ` — ${order.cancelReason}` : ""}</p>
          ) : (
            <>
              <div className="ord-dishes" title={`${progress.done} of ${progress.total} dishes ready or served`}>
                <span className="ord-dishes-text"><b>{progress.done}</b> of {progress.total} dishes ready</span>
                <span className="ord-bar" role="presentation"><span style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} /></span>
              </div>
              {progress.total > 0 && progress.done === progress.total ? (
                <p className="ord-pending ord-pending--ready">{orderStatus === "completed" ? "All dishes served" : "All dishes are ready to serve"}</p>
              ) : (
                <ul className="ord-pending-list">
                  {readyNames.length > 0 && <li className="is-ready"><i aria-hidden="true">✔</i><span><b>Ready to serve:</b> <NameList names={readyNames} /></span></li>}
                  {cooking.length > 0 && <li className="is-cooking"><i aria-hidden="true">◔</i><span><b>Cooking:</b> <NameList names={cooking} /></span></li>}
                  {notStarted.length > 0 && <li className="is-new"><i aria-hidden="true">●</i><span><b>Not started:</b> <NameList names={notStarted} /></span></li>}
                </ul>
              )}
            </>
          )}
        </div>

        {/* WHAT NEXT */}
        <div className="ord-zone ord-zone--money">
          <div className="ord-money">
            <span className="ord-total">{rupees(order.resolvedTotal)}</span>
            <PaymentBadge order={order} />
          </div>
          <div className="ord-actions bill-actions">
            <button type="button" className="ord-primary" onClick={(e) => { e.stopPropagation(); primary.run(); }}>
              {primary.label}
            </button>
            <button
              type="button"
              className="options-btn ord-more"
              aria-haspopup="dialog"
              aria-expanded={isMenuOpen}
              aria-label={`More actions for order ${order.id}`}
              onClick={(e) => { e.stopPropagation(); onOptionsClick(order.id); }}
            >
              More <span aria-hidden="true">▾</span>
            </button>

            {isMenuOpen && (
              <OrderActionsMenu
                title={`Order #${shortOrderId(order.id)}`}
                onClose={() => onOptionsClick(order.id)}
                items={[
                  { label: "Edit order", disabled: isOrderCancelled || isPaymentCompleted, note: whyLocked, onClick: () => onMenuAction("edit", order) },
                  { label: "Preview bill", disabled: isOrderCancelled, note: whyLocked, onClick: () => onMenuAction("preview", order) },
                  { label: "Print bill", disabled: isOrderCancelled, note: whyLocked, onClick: () => onMenuAction("print", order) },
                  { label: "Print kitchen ticket (KOT)", disabled: isOrderCancelled, note: whyLocked, onClick: () => onMenuAction("printKot", order) },
                  { label: "Payment status", disabled: isOrderCancelled, note: whyLocked, onClick: () => onMenuAction("paymentStatus", order) },
                  { label: "Add discount", disabled: isOrderCancelled || isPaymentCompleted, note: whyLocked, onClick: () => onMenuAction("discount", order) },
                  { label: "Full order details", onClick: () => navigate(`/orders/${order.id}`) },
                  { label: "Cancel order", danger: true, disabled: isOrderCancelled || isPaymentCompleted, note: whyLocked, onClick: () => onMenuAction("cancel", order) },
                ]}
              />
            )}
          </div>
        </div>
      </div>

      <button
        type="button"
        className="ord-toggle"
        aria-expanded={isActive}
        aria-controls={itemsId}
        onClick={() => onToggle(order.id)}
      >
        <span className="ord-chevron" aria-hidden="true" />
        {isActive ? "Hide dishes" : `Show ${order.items.length} ${order.items.length === 1 ? "dish" : "dishes"}`}
      </button>

      <div className={`order-sub-row ${isActive ? "open" : ""}`}>
        <div className="order-sub-content" id={itemsId} role="region" aria-label={`Dishes in order ${order.id}`} aria-hidden={!isActive}>
          <div className="order-sub-inner">
            <table className="order-items-table">
              <thead>
                <tr>
                  <th scope="col">Dish</th>
                  <th scope="col">Notes</th>
                  <th scope="col">Qty</th>
                  <th scope="col">Time</th>
                  <th scope="col">Status</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>

              <tbody>
                {order.items.map((item, idx) => {
                  const itemStatus = normalizeStatus(item.status);
                  const isCancellable =
                    itemStatus !== "cancelled" &&
                    itemStatus !== "completed" &&
                    itemStatus !== "service pickup" &&
                    normalizeStatus(order.status) !== "cancelled" &&
                    normalizePaymentStatus(order) !== "completed";
                  const canMarkReady = order.status === "preparing" && item.status === "preparing";

                  return (
                    <tr key={idx} className={itemStatus === "cancelled" ? "order-item-cancelled" : ""}>
                      <td data-label="Dish">
                        {item.categoryId === "combo" ? (
                          <span className="combo-item ord-dish-name">{item.dishName}</span>
                        ) : (
                          <button
                            type="button"
                            className="ord-dish-name ord-dish-link"
                            title="Open this dish"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(
                                `/dishes/${item.categoryId}/${item.dishId || "__custom__"}`,
                                { state: { fromOrder: true, orderItem: item } }
                              );
                            }}
                          >
                            {item.dishName}
                          </button>
                        )}
                      </td>

                      <td data-label="Notes">
                        {item.notes ? <span className="ord-note"><i aria-hidden="true">✎</i>{item.notes}</span> : <span className="ord-muted">No notes</span>}
                      </td>

                      <td data-label="Qty"><b className="ord-qty">×{item.qty ?? item.quantity}</b></td>

                      <td data-label="Time">
                        {item.pickupStatus === "on_time" && (
                          <span className="ord-timer ord-timer--ok"><i aria-hidden="true">✔</i>On time</span>
                        )}
                        {item.pickupStatus === "late" && (
                          <span className="ord-timer ord-timer--late"><i aria-hidden="true">⚠</i>Late</span>
                        )}
                        {!item.pickupStatus && <ItemTimer item={item} order={order} />}
                      </td>

                      <td data-label="Status"><StatusBadge status={itemStatus} /></td>

                      <td data-label="Action">
                        <div className="order-item-actions">
                          {canMarkReady && (
                            <Button3D
                              style={{ boxSizing: "border-box" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                onPickup({ orderId: order.id, itemIndex: idx, item });
                              }}
                            >
                              Mark ready
                            </Button3D>
                          )}

                          {itemStatus === "placed" && !isOrderCancelled && (
                            <span className="ord-muted ord-hint">{kitchenManual ? "Waiting for the kitchen to start" : "Starts automatically"}</span>
                          )}

                          {isCancellable && (
                            <Button3D
                              variant="cancel"
                              onClick={(e) => {
                                e.stopPropagation();
                                onCancelItem({ order, itemIndex: idx, item });
                              }}
                            >
                              Cancel dish
                            </Button3D>
                          )}

                          {itemStatus === "cancelled" && (
                            <span className="order-item-cancelled-label">Cancelled</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </article>
  );
});


const Orders = ({ adminData, setAdminData }) => {
  // Orders owns its own sort state instead of sharing App.js's global
  // sortConfig. The shared sortConfig was also written to by Categories,
  // Dishes, Stocks, Favourites, and Users — so navigating here after
  // sorting Users by "mobile" left sortConfig.key = "mobile", which falls
  // through to this page's `default: return 0` case and silently skips
  // sorting entirely. A page-local sort key avoids that cross-page leak.

  // ── Hooks

  const [sortConfig, setSortConfig] = useState({ key: "id", direction: "desc" });
  const { toast } = useToast();
  const navigate = useNavigate();
  const orders = adminData.orders || EMPTY_ARR;
  const [activeOrderIds, setActiveOrderIds] = useState([]);
  const [pickupConfirm, setPickupConfirm] = useState(null);
  const [statusFilter, setStatusFilter] = useState("live");   // "live" | "unpaid" | "completed" | "cancelled" | "all"
  const [modeFilter, setModeFilter] = useState("all");
  const [orderSearch, setOrderSearch] = useState("");
  const [originalBill, setOriginalBill] = useState(null);
  const [splitPeople, setSplitPeople] = useState("");
  const [splitBills, setSplitBills] = useState("");

  // Use local date string to avoid UTC offset shifting the date (e.g. UTC+5:30)
  const toLocalISO = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };
  const todayISO = toLocalISO(new Date());

  const getWeekRange = () => {
    const today = new Date();
    const day = today.getDay(); // 0=Sun
    const mon = new Date(today); mon.setDate(today.getDate() - (day === 0 ? 6 : day - 1));
    return { from: toLocalISO(mon), to: todayISO };
  };

  const getMonthRange = () => {
    const today = new Date();
    const first = new Date(today.getFullYear(), today.getMonth(), 1);
    return { from: toLocalISO(first), to: todayISO };
  };

  // Full previous calendar month (1st through last day) — distinct from
  // "This Month", which runs from the 1st of the current month to today.
  const getLastMonthRange = () => {
    const today = new Date();
    const firstOfLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const lastOfLastMonth = new Date(today.getFullYear(), today.getMonth(), 0);
    return { from: toLocalISO(firstOfLastMonth), to: toLocalISO(lastOfLastMonth) };
  };

  const [datePreset, setDatePreset] = useState(() => {
    const saved = JSON.parse(localStorage.getItem(DATE_STORAGE_KEY) || "null");
    return saved?.preset || "today";
  });

  const applyPreset = useCallback((preset) => {
    setDatePreset(preset);
    if (preset === "today") { setFromDate(todayISO); setToDate(todayISO); }
    else if (preset === "week") { const r = getWeekRange(); setFromDate(r.from); setToDate(r.to); }
    else if (preset === "month") { const r = getMonthRange(); setFromDate(r.from); setToDate(r.to); }
    else if (preset === "lastMonth") { const r = getLastMonthRange(); setFromDate(r.from); setToDate(r.to); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayISO]);

  const toggleOrder = useCallback((orderId) => {
    setActiveOrderIds(prev =>
      prev.includes(orderId)
        ? prev.filter(id => id !== orderId)
        : [...prev, orderId]
    );
  }, []);

  // Always recompute range from saved preset so "month"/"week" are never stale
  const [fromDate, setFromDate] = useState(() => {
    const saved = JSON.parse(localStorage.getItem(DATE_STORAGE_KEY) || "null");
    const preset = saved?.preset || "today";
    if (preset === "month") {
      const d = new Date(); const first = new Date(d.getFullYear(), d.getMonth(), 1);
      const y = first.getFullYear(), m = String(first.getMonth() + 1).padStart(2, "0"), day = String(first.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    }
    if (preset === "week") {
      const today = new Date();
      const day = today.getDay();
      const mon = new Date(today);
      mon.setDate(today.getDate() - (day === 0 ? 6 : day - 1));
      return `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, "0")}-${String(mon.getDate()).padStart(2, "0")}`;
    }
    if (preset === "lastMonth") {
      const d = new Date(); const first = new Date(d.getFullYear(), d.getMonth() - 1, 1);
      const y = first.getFullYear(), m = String(first.getMonth() + 1).padStart(2, "0"), day = String(first.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    }
    return saved?.fromDate || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(new Date().getDate()).padStart(2, "0")}`;
  });

  const [toDate, setToDate] = useState(() => {
    const saved = JSON.parse(localStorage.getItem(DATE_STORAGE_KEY) || "null");
    const preset = saved?.preset || "today";
    // For month and week, "to" is always today
    const n = new Date();
    const todayLocal = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
    if (preset === "month" || preset === "week") return todayLocal;
    if (preset === "lastMonth") {
      const lastOfLastMonth = new Date(n.getFullYear(), n.getMonth(), 0);
      return `${lastOfLastMonth.getFullYear()}-${String(lastOfLastMonth.getMonth() + 1).padStart(2, "0")}-${String(lastOfLastMonth.getDate()).padStart(2, "0")}`;
    }
    return saved?.toDate || todayLocal;
  });

  // Time-of-day filter — persisted alongside the date range so a saved
  // "today, 6pm–9pm dinner service" style filter survives a refresh.
  const [fromTime, setFromTime] = useState(() => {
    const saved = JSON.parse(localStorage.getItem(DATE_STORAGE_KEY) || "null");
    return saved?.fromTime || "";
  });
  const [toTime, setToTime] = useState(() => {
    const saved = JSON.parse(localStorage.getItem(DATE_STORAGE_KEY) || "null");
    return saved?.toTime || "";
  });
  const location = useLocation();
  const isOrdersPage = location.pathname === "/orders";
  const orderRefs = useRef({});
  const [openMenuOrderId, setOpenMenuOrderId] = useState(null);
  const editBillPopup = usePopupAnimation({
    duration: MODAL_ANIM_EXIT_DURATION,
    inClass: "modal-anim-in",
    outClass: "modal-anim-out",
  });
  const previewBillPopup = usePopupAnimation({
    duration: MODAL_ANIM_EXIT_DURATION,
    inClass: "modal-anim-in",
    outClass: "modal-anim-out",
  });
  const [editableBill, setEditableBill] = useState(null);
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30000);   // keeps "6 min ago" honest
    return () => clearInterval(id);
  }, []);
  const [cancelItemReason, setCancelItemReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [cancelReasonOption, setCancelReasonOption] = useState("");
  const [cancelItemReasonOption, setCancelItemReasonOption] = useState("");
  const [discountPercent, setDiscountPercent] = useState("");
  const [discountReason, setDiscountReason] = useState("");
  const cancelOrderPopup = usePopupAnimation({
    duration: MODAL_ANIM_EXIT_DURATION,
    inClass: "modal-anim-in",
    outClass: "modal-anim-out",
  });
  const cancelItemPopup = usePopupAnimation({
    duration: MODAL_ANIM_EXIT_DURATION,
    inClass: "modal-anim-in",
    outClass: "modal-anim-out",
  });
  const discountPopup = usePopupAnimation({
    duration: MODAL_ANIM_EXIT_DURATION,
    inClass: "modal-anim-in",
    outClass: "modal-anim-out",
  });
  const paymentStatusModal = usePopupAnimation({
    duration: MODAL_ANIM_EXIT_DURATION,
    inClass: "modal-anim-in",
    outClass: "modal-anim-out",
  });

  const CANCEL_REASONS = [
    "Customer changed their mind",
    "Item out of stock",
    "Kitchen delay / unable to prepare",
    "Order placed by mistake",
    "Others",
  ];
  const tableWrapperRef = useRef(null);

  // Jump-to-row (from the top bar / the live-orders sheet): the filters in location.state are applied a render later, so
  // keep trying after every render until the row exists (give up after 5 s), then scroll to it and blink it.
  const pendingScroll = useRef(null);
  useEffect(() => {
    const id = location.state?.scrollToOrderId;
    if (id) pendingScroll.current = { id, until: Date.now() + 5000 };
  }, [location.state]);
  useEffect(() => {
    const p = pendingScroll.current;
    if (!p) return;
    if (Date.now() > p.until) { pendingScroll.current = null; return; }
    const el = orderRefs.current[p.id];
    if (!el) return;
    pendingScroll.current = null;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("blink");
    setTimeout(() => { el.classList.remove("blink"); }, 1800);
  });

  // Creates a UPI QR payment record for this bill and returns the
  // upi://pay deep-link to encode as the printed-receipt QR (the
  // on-screen bill preview uses UpiQrSection directly instead, which
  // creates its own record the same way). No fallback UPI ID here on
  // failure — if this fails, it's because Razorpay isn't configured
  // (or a genuine network/server error), and silently printing a QR
  // against some other placeholder would send a real customer's real
  // payment to the wrong account — a bug far worse than a receipt
  // printing without a QR and an error being surfaced instead.
  const buildUpiUrl = useCallback(async (amount, orderId, billNo = null) => {
    try {
      const res = await api.post("/payments/orders", { orderId, billNo, amount: Number(amount) });
      // qrImageContent is Razorpay's underlying upi://pay?... string —
      // the thermal print server (print-bridge/print-server.js) draws a QR from
      // whatever string it's given via escpos's qrimage(), so this is
      // the one field it actually needs; qrImageUrl (the hosted PNG)
      // is for on-screen display only, see UpiQrSection above.
      return res.data?.qrImageContent || null;
    } catch (err) {
      console.error("Could not generate UPI payment QR for printed bill", err);
      toast.error(err?.response?.data?.error || "Could not generate payment QR — printing receipt without one.");
      return null;
    }
  }, [toast]);

  /* ---------------- SAFE TOTAL RESOLUTION ---------------- */
  const resolveItemTotal = useCallback(
    (item) =>
      Number(
        item.totalPrice ??
        (item.price && item.qty ? item.price * item.qty : 0)
      ),
    []
  );

  /* ---------------- NORMALIZE ORDERS (RUNS ONCE PER CHANGE) ---------------- */
  const normalizedOrders = useMemo(() => {
    return orders.map(o => ({
      ...o,
      resolvedTotal:
        o.totalAmount ??
        o.items.reduce(
          (sum, item) => sum + resolveItemTotal(item),
          0
        ),
    }));
  }, [orders, resolveItemTotal]);

  const baseFilteredOrders = useMemo(() => {
    const from = new Date(fromDate);
    from.setHours(0, 0, 0, 0);

    const to = new Date(toDate);
    to.setHours(23, 59, 59, 999);

    return normalizedOrders.filter(order => {
      if (!order.date) return false;

      const orderDate = new Date(order.date);
      const withinDate = orderDate >= from && orderDate <= to;

      const withinTime = (() => {
        if (!fromTime && !toTime) return true;
        const hh = String(orderDate.getHours()).padStart(2, "0");
        const mm = String(orderDate.getMinutes()).padStart(2, "0");
        const hm = `${hh}:${mm}`;
        if (fromTime && hm < fromTime) return false;
        if (toTime && hm > toTime) return false;
        return true;
      })();


      const orderMode = (order.mode || "take away").toLowerCase();

      const matchesMode =
        modeFilter === "all" ||
        orderMode === modeFilter;

      const q = orderSearch.trim().toLowerCase();
      const matchesSearch = !q || (
        (order.id || "").toLowerCase().includes(q) ||
        (order.userName || "").toLowerCase().includes(q) ||
        order.items.some(i => (i.dishName || "").toLowerCase().includes(q)) ||
        String(order.tableNo ?? "").includes(q)
      );

      return withinDate && withinTime && matchesMode && matchesSearch;
    });
  }, [normalizedOrders, fromDate, toDate, fromTime, toTime, modeFilter, orderSearch]);

  // The tabs: what the person is trying to do, not raw database statuses.
  //   Live = being cooked or waiting to be served · Unpaid = not paid yet (and not cancelled) · Completed · Cancelled · All
  const matchesView = (order, view) => {
    const st = normalizeStatus(order.status);
    switch (view) {
      case "all": return true;
      case "live": return st !== "completed" && st !== "cancelled";
      case "unpaid": return st !== "cancelled" && normalizePaymentStatus(order) !== "completed";
      case "completed": return st === "completed";
      case "cancelled": return st === "cancelled";
      default: return st === view; // an older status value passed in by a link
    }
  };

  // Everything except the tab — so each tab can show how many orders it holds for the current period / type / search.
  const statusCounts = useMemo(() => {
    const c = { all: baseFilteredOrders.length, live: 0, unpaid: 0, completed: 0, cancelled: 0 };
    baseFilteredOrders.forEach(o => { ["live", "unpaid", "completed", "cancelled"].forEach(v => { if (matchesView(o, v)) c[v] += 1; }); });
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseFilteredOrders]);

  const filteredOrders = useMemo(
    () => baseFilteredOrders.filter(o => matchesView(o, statusFilter)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [baseFilteredOrders, statusFilter]
  );

  const sortedOrders = useMemo(() => {
    const data = [...filteredOrders];

    const sortKey = sortConfig.key ?? "id";
    const sortDir = sortConfig.direction ?? "desc";

    data.sort((a, b) => {

      // PRIORITY FIRST (GLOBAL OVERRIDE)
      if (a.priority && !b.priority) return -1;
      if (!a.priority && b.priority) return 1;

      // NORMAL SORTING
      switch (sortKey) {
        case "id": {
          const idA = a.id || "";
          const idB = b.id || "";
          return sortDir === "asc"
            ? idA.localeCompare(idB)
            : idB.localeCompare(idA);
        }

        case "date":
          return sortDir === "asc"
            ? new Date(a.date) - new Date(b.date)
            : new Date(b.date) - new Date(a.date);

        case "total":
          return sortDir === "asc"
            ? a.resolvedTotal - b.resolvedTotal
            : b.resolvedTotal - a.resolvedTotal;

        case "status":
          return sortDir === "asc"
            ? statusRank(a.status) - statusRank(b.status)
            : statusRank(b.status) - statusRank(a.status);

        default:
          return 0;
      }
    });

    return data;
  }, [filteredOrders, sortConfig]);

  const { displayLimit, sentinelRef, hasMore, isLoadingMore } =
    useInfiniteScroll(sortedOrders.length, 50, tableWrapperRef.current);

  const deriveOrderStatusFromItems = useCallback((items, currentStatus) => {
    if (normalizeStatus(currentStatus) === "cancelled") return "cancelled";
    const activeItems = items.filter(i => normalizeStatus(i.status) !== "cancelled");
    if (activeItems.length === 0) return "cancelled";
    if (activeItems.every(i => i.status === "completed")) return "completed";
    if (activeItems.some(i => i.status === "preparing" || i.status === "service pickup"))
      return "preparing";
    return "placed";
  }, []);

  useEffect(() => {
    if (!orders.length) return;

    let changed = false;

    const normalized = orders.map(o => {
      const items = o.items.map(item => {
        const updated = {
          ...item,
          status: item.status || "placed",
          createdAt: item.createdAt || o.createdAt,
          pickupAt: item.pickupAt || null
        };

        if (
          item.status === updated.status &&
          item.createdAt === updated.createdAt &&
          item.pickupAt === updated.pickupAt
        ) {
          return item;
        }

        changed = true;
        return updated;
      });

      if (items === o.items && o.status) {
        return o;
      }

      changed = true;

      return {
        ...o,
        status: o.status || "placed",
        items
      };
    });

    if (!changed) return;

    setAdminData(prev => ({
      ...prev,
      orders: normalized
    }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setAdminData]);

  // Kitchen Display "chefs control the status" switch (venue-wide). When on, this page must NOT auto-start dishes after
  // 1 minute or auto-complete them after 1 minute — the kitchen does that. Unset / unreachable → the original automatic
  // behaviour is unchanged.
  const [kitchenManual, setKitchenManual] = useState(false);
  const manualFlowRef = useRef(false);
  useEffect(() => {
    let cancelled = false;
    const apply = (v) => { manualFlowRef.current = !!v; setKitchenManual(!!v); };
    api.get("/kdsSettings")
      .then((r) => { if (!cancelled) apply(r.data?.manualFlow); })
      .catch(() => { /* no access to the setting → keep the automatic behaviour */ });
    const onChange = (evt) => { if (evt?.resource === "kdsSettings" && evt.payload) apply(evt.payload.manualFlow); };
    socket.on("data-change", onChange);
    return () => { cancelled = true; socket.off("data-change", onChange); };
  }, []);

  useEffect(() => {

    if (!isOrdersPage) return;

    const interval = setInterval(() => {

      setAdminData(prev => {

        let changed = false;

        const updatedOrders = prev.orders.map(order => {

          let orderChanged = false;
          const start = new Date(order.createdAt).getTime();

          const items = order.items.map(item => {

            if (!manualFlowRef.current && item.status === "placed" && Date.now() - start >= ONE_MIN) {
              orderChanged = true;
              return { ...item, status: "preparing" };
            }

            if (!manualFlowRef.current && item.status === "service pickup" && item.pickupAt) {
              const pickupStart = new Date(item.pickupAt).getTime();

              if (!isNaN(pickupStart) && Date.now() - pickupStart >= ONE_MIN) {
                orderChanged = true;
                return { ...item, status: "completed" };
              }
            }

            return item;
          });

          const newStatus = deriveOrderStatusFromItems(items, order.status);

          if (!orderChanged && newStatus === order.status) return order;

          changed = true;

          const updatedOrder = {
            ...order,
            items,
            status: newStatus
          };

          // persistOrder() does PUT /orders/:id, and the server itself
          // broadcasts the resulting "data-change" event to other tabs
          // (this tab is excluded via the X-Socket-Id header in api.js).
          // We do NOT also call socket.emit("data-change", ...) here —
          // the server has no listener for an incoming client-side
          // "data-change" event, so that call was a no-op, and removing
          // it also removes one of the two redundant code paths that
          // were racing against this same optimistic update.
          if (orderChanged || newStatus !== order.status) {
            persistOrder(updatedOrder);
          }

          return updatedOrder;
        });

        return changed
          ? { ...prev, orders: updatedOrders }
          : prev;

      });

    }, 5000);

    return () => clearInterval(interval);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOrdersPage, setAdminData]);

  useEffect(() => {
    localStorage.setItem(
      DATE_STORAGE_KEY,
      JSON.stringify({ fromDate, toDate, preset: datePreset, fromTime, toTime })
    );
  }, [fromDate, toDate, datePreset, fromTime, toTime]);

  useEffect(() => {
    if (!location.state) return;

    const { mode, status, fromDate: fd, toDate: td } = location.state;

    if (location.state.resetFilters) { setFromTime(""); setToTime(""); setOrderSearch(""); }   // jump-to-row: nothing may hide the target
    if (mode) setModeFilter(mode);
    if (status) setStatusFilter(["placed", "preparing", "service pickup"].includes(status) ? "live" : status);
    if (fd) setFromDate(fd);
    if (td) setToDate(td);

  }, [location.state]);

  // Note: the status/mode filters render via CustomDropdown, which owns
  // its own open/close state internally — a leftover
  // window-click-to-close-dropdowns effect (referencing state that no
  // longer exists) used to live here and has been removed.

  const exportOrders = (orders, from, to) => {
    if (!orders.length) {
      toast.warning("No orders in selected date range");
      return;
    }

    const rows = [];

    sortedOrders.forEach(order => {
      order.items.forEach((item, index) => {
        const ingredients = (item.ingredients || [])
          .map(i => `${i.name} - ${i.quantity}g`)
          .join(", ");

        rows.push({
          OrderID: index === 0 ? order.id : "",
          Date: index === 0 ? formatDisplayDate(order.date) : "",
          Time: index === 0 ? formatIndianTime(order.date, order.time) : "",
          Customer: index === 0 ? (order.userName || "Guest") : "",
          Category: item.categoryName || item.categoryId || "",
          Dish: item.dishName,
          Quantity: item.quantity ?? item.qty ?? 0,
          Customized: item.isCustomized ? "Yes" : "No",
          Ingredients: ingredients
        });
      });
    });

    exportToExcel({ rows, sheetName: "Orders", fileName: `orders_${from}_to_${to}.xlsx` });
  };

  // Builds the printer-shaped payload for a single receipt. `overrides`
  // lets split-bill printing swap in a filtered item list / per-bill
  // totals without duplicating the base mapping logic.
  const buildPrinterOrder = async (order, overrides = {}) => {
    // Must match BillLayout's own `totals` memo exactly — both the
    // on-screen Preview/QR amount and the printed receipt/QR amount
    // have to agree, or "Print" can end up requesting a UPI payment
    // for a different amount than the one already showing on screen
    // (and therefore a different payment record with a different QR
    // string — see the point-4 fix in buildUpiUrl's caller below).
    // order.resolvedTotal is NOT a safe substitute here: it can come
    // from a stale cached order.totalAmount, and even when summed live
    // it doesn't exclude cancelled items the way BillLayout's
    // activeItems filter does.
    const totalWithGST = overrides.totalWithGST || order.totalWithGST || (() => {
      const activeItems = (order.items || []).filter(i => normalizeStatus(i.status) !== "cancelled");
      const subTotal = activeItems.reduce((sum, i) => sum + Number(i.totalPrice || 0), 0);
      return computeBillTotal(subTotal, order.discount?.percent);
    })();

    const sourceItems = overrides.items || order.items;

    // Once the order's payment is already completed, there's nothing left
    // to collect — printing/re-printing a receipt must NOT create yet
    // another payment record every time (buildUpiUrl below does exactly
    // that unconditionally). Each of those stray records leaves behind
    // its own Payment document stuck at PENDING forever (nobody ever
    // scans a QR nobody asked for), and since GET /payments/orders
    // returns the newest one first, that dangling PENDING record — not
    // the real PAID one — is what the Payment Status modal then shows,
    // even though the order is genuinely fully paid. Skip QR creation
    // entirely here.
    const upiUrl = overrides.upiUrl
      || (normalizePaymentStatus(order) === "completed" ? null : await buildUpiUrl(totalWithGST.total, order.id, overrides.billNo ?? null));

    return {
      id: order.id,
      date: order.date,
      time: order.time,
      tableNo: order.tableNo,
      staffName: order.staffName,
      attenderName: order.attenderName || undefined,
      userName: order.userName || "Guest",
      items: sourceItems.map(item => ({
        dishName: item.dishName,
        quantity: item.quantity,
        totalPrice: item.totalPrice,
        selectedSize: item.selectedSize,
        spiciness: item.spiciness
      })),
      totalWithGST,
      upiUrl,
      ...(overrides.splitLabel ? { splitLabel: overrides.splitLabel } : {}),
      ...(overrides.perHeadNote ? { perHeadNote: overrides.perHeadNote } : {})
    };
  };

  // Ends the customer's session once the bill has actually printed.
  const expireCustomerSession = async (orderId) => {
    try {
      await api.post(`/orders/${orderId}/bill-printed`);
    } catch (err) {
      console.warn("Could not expire customer session after print", err);
    }
  };

  const printBill = async (order) => {
    // previewBillOrder / editableBill (built via recalcOrderTotals) already
    // carry a correct totalWithGST object computed from the actual line
    // items. Orders coming straight from the table only have
    // `resolvedTotal`. Prefer the former — recomputing from
    // resolvedTotal when it's missing (e.g. after a bill edit) was
    // silently producing NaN/undefined totals that never made it to the
    // printer.

    // ── SPLIT AMOUNT: still a single receipt with every item listed —
    //    the split is only a payment note ("split N ways, ₹X/head")
    //    printed at the bottom, not a change to what's billed.
    if (order.splitType === "amount" && order.splitDetails?.customers > 0) {
      const { customers, perHead } = order.splitDetails;
      const printerOrder = await buildPrinterOrder(order, {
        perHeadNote: `Split ${customers} ways — ₹${perHead} per head`
      });

      const result = await sendBillToPrinter(socket, printerOrder);
      if (!result.success) {
        toast.error(result.error || "Failed to print bill");
        console.error("Bill print failed:", result.error);
      } else {
        expireCustomerSession(order.id);
      }
      return;
    }

    // ── SPLIT BILL: item-level split — each bill only lists the dishes
    //    assigned to it (via the per-row bill picker), with its own
    //    subtotal/tax/total computed from just those items. Prints one
    //    receipt per bill.
    if (order.splitType === "bill" && order.splitBillCount > 0) {
      const billCount = Number(order.splitBillCount);
      const discountPercent = Math.max(0, Math.min(100, Number(order.discount?.percent) || 0));

      const unassigned = order.items.filter(it => !it.billAssignment);
      if (unassigned.length > 0) {
        toast.error(`${unassigned.length} item(s) aren't assigned to a bill yet — assign every dish before printing.`);
        return;
      }

      let allOk = true;
      for (let billNo = 1; billNo <= billCount; billNo++) {
        const billItems = order.items.filter(it => Number(it.billAssignment) === billNo);
        if (billItems.length === 0) continue; // nothing assigned to this bill — skip, don't print an empty receipt

        const subTotal = +billItems.reduce((sum, it) => sum + Number(it.totalPrice || 0), 0).toFixed(2);
        const totalWithGST = computeBillTotal(subTotal, discountPercent);

        const printerOrder = await buildPrinterOrder(order, {
          items: billItems,
          totalWithGST,
          billNo,
          splitLabel: `Bill ${billNo} of ${billCount}`
        });

        const result = await sendBillToPrinter(socket, printerOrder);
        if (!result.success) {
          allOk = false;
          toast.error(result.error || `Failed to print bill ${billNo}/${billCount}`);
          console.error(`Split bill ${billNo}/${billCount} print failed:`, result.error);
        }
      }
      if (allOk) {
        toast.success(`Printed ${billCount} split bills`);
        expireCustomerSession(order.id);
      }
      return;
    }

    // ── NORMAL (unsplit) bill — single receipt, unchanged behaviour.
    const printerOrder = await buildPrinterOrder(order);
    const result = await sendBillToPrinter(socket, printerOrder);
    if (!result.success) {
      toast.error(result.error || "Failed to print bill");
      console.error("Bill print failed:", result.error);
    } else {
      expireCustomerSession(order.id);
    }
  };

  const printKot = async (order) => {
    const printerOrder = {
      id: order.id,
      date: order.date,
      time: order.time,
      tableNo: order.tableNo,
      staffName: order.userName,
      attenderName: order.attenderName || undefined,
      priority: !!order.priority,
      notes: [order.notes, order.note, order.orderNotes, order.specialInstructions].find(v => typeof v === "string" && v.trim()) || "",
      items: (order.items || [])
        .filter(item => normalizeStatus(item.status) !== "cancelled")
        .map(item => ({
          dishName: item.dishName,
          quantity: item.quantity,
          selectedSize: item.selectedSize,
          spiciness: item.spiciness,
          notes: item.notes
        }))
    };

    const result = await sendKotToPrinter(socket, printerOrder);
    if (!result.success) {
      toast.error(result.error || "Failed to print KOT");
      console.error("KOT print failed:", result.error);
    } else {
      toast.success("KOT sent to printer");
    }
  };

  const cancelOrder = async (order, reason) => {
    const updatedOrder = {
      ...order,
      status: "cancelled",
      cancelReason: reason.trim(),
      cancelledAt: new Date().toISOString(),
      items: order.items.map(item => ({
        ...item,
        status: "cancelled"
      }))
    };

    // 1. INSTANT UI UPDATE
    setAdminData(prev => ({
      ...prev,
      orders: prev.orders.map(o => (o.id === order.id ? updatedOrder : o))
    }));

    // 2. BACKEND UPDATE
    try {
      await persistOrderEverywhere(updatedOrder);
      socket.emit("data-change", {
        resource: "orders",
        action: "updated",
        payload: updatedOrder
      });
      toast.success("Order cancelled");
    } catch (err) {
      toast.error("Failed to cancel order");
      console.error("Failed to cancel order", err);
    }
  };

  const cancelOrderItem = async (order, itemIndex, reason) => {
    const items = order.items.map((item, idx) =>
      idx === itemIndex
        ? {
          ...item,
          status: "cancelled",
          cancelReason: reason.trim(),
          cancelledAt: new Date().toISOString(),
          // Zero out billing contribution — cancelled dishes shouldn't be charged.
          totalPrice: 0
        }
        : item
    );

    const recalced = recalcOrderTotals({ ...order, items });
    const newStatus = deriveOrderStatusFromItems(recalced.items, order.status);

    const updatedOrder = {
      ...recalced,
      status: newStatus
    };

    // 1. INSTANT UI UPDATE
    setAdminData(prev => ({
      ...prev,
      orders: prev.orders.map(o => (o.id === order.id ? updatedOrder : o))
    }));

    // 2. BACKEND UPDATE
    try {
      await persistOrderEverywhere(updatedOrder);
      socket.emit("data-change", {
        resource: "orders",
        action: "updated",
        payload: updatedOrder
      });
      toast.success("Dish cancelled");
    } catch (err) {
      toast.error("Failed to cancel dish");
      console.error("Failed to cancel dish", err);
    }
  };

  const applyDiscount = async (order, percent, reason) => {
    const pct = Math.max(0, Math.min(100, Number(percent) || 0));

    const updatedOrder = recalcOrderTotals({
      ...order,
      discount: { percent: pct, reason: reason.trim() }
    });

    // 1. INSTANT UI UPDATE
    setAdminData(prev => ({
      ...prev,
      orders: prev.orders.map(o => (o.id === order.id ? updatedOrder : o))
    }));

    // 2. BACKEND UPDATE
    try {
      await persistOrderEverywhere(updatedOrder);
      socket.emit("data-change", {
        resource: "orders",
        action: "updated",
        payload: updatedOrder
      });
      toast.success("Discount applied");
    } catch (err) {
      toast.error("Failed to apply discount");
      console.error("Failed to apply discount", err);
    }
  };

  // Instantly resets both bill overlays' data with no exit animation —
  // used right before opening a fresh one (edit/preview), never as a
  // user-facing "close" action. Animating here was the bug: it queued a
  // close timeout that later fired and nulled out the very overlay that
  // had just been opened, making edit/preview look like they closed
  // themselves instantly.
  const resetBillOverlaysForOpen = useCallback(() => {
    editBillPopup.close();
    previewBillPopup.close();
    if (originalBill) setEditableBill(originalBill);
    setOriginalBill(null);
    setSplitPeople("");
    setSplitBills("");
  }, [editBillPopup, previewBillPopup, originalBill]);

  // User-facing close for either bill overlay — plays the exit animation,
  // then clears the shared edit-form state once it finishes.
  const closeAllBillOverlays = useCallback(() => {
    const finishReset = () => {
      setOriginalBill((current) => {
        if (current) setEditableBill(current);
        return null;
      });
      // Reset the split-input fields too — otherwise a half-typed "3" left
      // in the Split Amount/Split Bill box would carry over into the next
      // order's edit session and could be applied by mistake.
      setSplitPeople("");
      setSplitBills("");
    };
    if (editBillPopup.isOpen) editBillPopup.close(finishReset);
    else if (previewBillPopup.isOpen) previewBillPopup.close(finishReset);
  }, [editBillPopup, previewBillPopup]);

  const closeOptionsMenu = useCallback(() => {
    setOpenMenuOrderId(null);
  }, []);

  // No outside-click listener needed here: OrderActionsMenu's own
  // .cdd-overlay backdrop (mirroring CustomDropdown) already closes the
  // menu on any click outside the popup card, same pattern as the
  // Dishes-page "Select Ingredient" dropdown.

  // Single dispatcher for every row-level dropdown action — keeps the
  // custom (non-portal) dropdown's per-item onClick handlers thin.
  const handleMenuAction = useCallback((action, order) => {
    closeOptionsMenu();

    switch (action) {
      case "edit": {
        resetBillOverlaysForOpen();
        const cloned = JSON.parse(JSON.stringify(order));
        setEditableBill(cloned);
        setOriginalBill(cloned);
        editBillPopup.open();
        break;
      }
      case "preview":
        resetBillOverlaysForOpen();
        previewBillPopup.open(order);
        break;
      case "print":
        printBill(order);
        break;
      case "printKot":
        printKot(order);
        break;
      case "paymentStatus":
        paymentStatusModal.open(order);
        break;
      case "discount":
        discountPopup.open(order);
        setDiscountPercent(order?.discount?.percent != null ? String(order.discount.percent) : "");
        setDiscountReason(order?.discount?.reason || "");
        break;
      case "cancel":
        cancelOrderPopup.open(order);
        setCancelReason("");
        setCancelReasonOption("");
        break;
      default:
        break;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closeOptionsMenu, resetBillOverlaysForOpen, editBillPopup, previewBillPopup, paymentStatusModal, discountPopup, cancelOrderPopup]);

  // No loading check here: App.js already gates the entire route tree
  // behind its own top-level loading screen (isAppLoading) and only
  // mounts this page once fetchAllData has fully resolved — so by the
  // time Orders.js renders at all, `adminData.orders` is guaranteed to
  // be the real, current result. A branch with zero orders (a brand-new
  // venue, for instance) is a valid final state, not a sign that data is
  // still loading, so an empty array here should render the normal empty
  // orders table, not a spinner.

  const recalcOrderTotals = (order) => {
    const items = order.items.map(item => {
      // Cancelled items must never contribute to the bill — their price
      // was zeroed out at cancellation time (see cancelOrderItem), and
      // recomputing totalPrice here from quantity×price would silently
      // undo that zeroing (qty/price are still stored on the item even
      // after it's cancelled) and add the dish's cost right back into
      // the total.
      if (normalizeStatus(item.status) === "cancelled") {
        return { ...item, totalPrice: 0 };
      }

      const qty = Number(item.quantity || 0);
      const price = Number(
        item.price ??
        item.unitPrice ??
        resolveUnitPrice(item)
      );

      const totalPrice = +(qty * price).toFixed(2);

      return {
        ...item,
        quantity: qty,
        price,
        unitPrice: price,
        totalPrice
      };
    });

    // Cancelled items are excluded here too (not just relying on their
    // totalPrice being 0 above) so the bill total is unambiguously
    // computed only from active items.
    const subTotal = +items
      .filter(i => normalizeStatus(i.status) !== "cancelled")
      .reduce((sum, i) => sum + i.totalPrice, 0)
      .toFixed(2);

    const discountPct = Math.max(0, Math.min(100, Number(order.discount?.percent) || 0));
    const { discountAmount, taxableAmount, cgst, sgst, total } = computeBillTotal(subTotal, discountPct);

    return {
      ...order,
      items,
      totalAmount: taxableAmount,
      totalWithGST: {
        subTotal,
        discountPercent: discountPct,
        discountAmount,
        cgst,
        sgst,
        total
      }
    };
  };

  const applySplitAmount = () => {
    if (!splitPeople || isNaN(splitPeople)) return;

    // Same "exclude cancelled items" rule as every other total on this
    // page (BillLayout's totals/billGroups, buildPrinterOrder) — this
    // previously summed ALL items including cancelled ones, which could
    // make a per-head split amount larger than the bill actually is.
    const subTotal = editableBill.items
      .filter(i => normalizeStatus(i.status) !== "cancelled")
      .reduce((sum, i) => sum + Number(i.totalPrice || 0), 0);

    // Split the GST-INCLUSIVE total, not the pre-tax subtotal — a
    // per-head amount that excluded tax would mean the group
    // collectively pays less than the actual bill (the tax has to come
    // from somewhere). Uses the same computeBillTotal every other total
    // on this page goes through, so this splits exactly the number
    // shown as "TOTAL" on the bill, not a different, untaxed figure.
    const { total } = computeBillTotal(subTotal, editableBill.discount?.percent);

    // Rounded to the nearest whole rupee — an unrounded per-head amount
    // (e.g. "150.3333...") is not a payable UPI amount and doesn't match
    // how every other total on this page rounds. Note N people at a
    // rounded per-head amount can sum to slightly more/less than the
    // bill's own rounded total (a small fraction of a rupee either way,
    // depending on N) — an unavoidable consequence of splitting a
    // rounded whole-rupee total evenly; kept simple/predictable rather
    // than distributing the remainder unevenly across guests.
    const perHead = Math.round(total / Number(splitPeople));

    setEditableBill(prev => ({
      ...prev,
      splitType: "amount",
      splitDetails: {
        customers: Number(splitPeople),
        perHead
      }
    }));
  };

  const applySplitBill = () => {
    if (!splitBills || isNaN(splitBills)) return;
    const billCount = Number(splitBills);
    if (billCount < 1) return;

    // Item-level split: create `billCount` empty bill slots and clear any
    // existing assignments so staff can pick which bill each dish goes to
    // via the per-row bill-picker, rather than guessing an even split.
    setEditableBill(prev => ({
      ...prev,
      splitType: "bill",
      splitBillCount: billCount,
      items: prev.items.map(item => ({ ...item, billAssignment: null }))
    }));
  };

  const onBillAssign = (itemIndex, billNo) => {
    setEditableBill(prev => ({
      ...prev,
      items: prev.items.map((item, idx) =>
        idx === itemIndex ? { ...item, billAssignment: billNo } : item
      )
    }));
  };

  // "filters" = period, time, type and search. The tabs are navigation, not filters.
  const filtersActive = Boolean(orderSearch.trim()) || modeFilter !== "all" || Boolean(fromTime) || Boolean(toTime) || datePreset !== "today";
  const clearFilters = () => {
    setOrderSearch("");
    setModeFilter("all");
    setFromTime("");
    setToTime("");
    applyPreset("today");
  };

  const SORTS = [
    { value: "id:desc", label: "Newest first" },
    { value: "id:asc", label: "Oldest first" },
    { value: "total:desc", label: "Highest total" },
    { value: "total:asc", label: "Lowest total" },
    { value: "status:asc", label: "Not started first" },
  ];

  const TABS = [
    { key: "live", label: "Live", hint: "Being cooked or waiting to be served" },
    { key: "unpaid", label: "Unpaid", hint: "Not paid yet" },
    { key: "completed", label: "Completed", hint: "Fully served" },
    { key: "cancelled", label: "Cancelled", hint: "Cancelled orders" },
    { key: "all", label: "All", hint: "Every order in this period" },
  ];

  const moreFiltersActive = Boolean(fromTime) || Boolean(toTime) || datePreset === "custom";

  return (
    <div className="orders-page">
      <div className="orders-header">
        <div className="orders-header-div">
          <div className="header-title-row">
            <PageBack />
            <div className="header-title-col">
              <div className="header-title-with-count">
                <h2 className="orders-title">Orders</h2>
                <span className="result-count" aria-live="polite">{sortedOrders.length} {sortedOrders.length === 1 ? "order" : "orders"}</span>
              </div>
            </div>
          </div>
          <Button3D style={{ marginLeft: "auto" }} onClick={() => exportOrders(filteredOrders, fromDate, toDate)}>
            Export
          </Button3D>
        </div>

        <div className="ord-tabs" role="tablist" aria-label="Which orders to show">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={statusFilter === t.key}
              title={t.hint}
              className={`ord-tab ord-tab--${t.key}${statusFilter === t.key ? " active" : ""}`}
              onClick={() => setStatusFilter(t.key)}
            >
              <span>{t.label}</span>
              <b>{statusCounts[t.key] || 0}</b>
            </button>
          ))}
        </div>

        <div className="ord-toolbar">
          <div className="orders-search-wrapper ord-search">
            <input
              type="search"
              className="search-input"
              placeholder="Search order, table, customer or dish"
              aria-label="Search orders by order ID, table, customer or dish"
              value={orderSearch}
              onChange={e => setOrderSearch(allowTextInput(orderSearch, e.target.value, 100, 5))}
            />
            {orderSearch && (
              <button type="button" className="orders-search-clear" aria-label="Clear search" onClick={() => setOrderSearch("")}>✕</button>
            )}
          </div>

          <div className="ord-seg" role="group" aria-label="Order type">
            {[["all", "All types"], ["dine in", "Dine in"], ["take away", "Take away"]].map(([v, label]) => (
              <button key={v} type="button" aria-pressed={modeFilter === v} className={modeFilter === v ? "on" : ""} onClick={() => setModeFilter(v)}>{label}</button>
            ))}
          </div>

          <div className="ord-seg" role="group" aria-label="Period">
            {[["today", "Today"], ["week", "This week"], ["month", "This month"], ["lastMonth", "Last month"]].map(([v, label]) => (
              <button key={v} type="button" aria-pressed={datePreset === v} className={datePreset === v ? "on" : ""} onClick={() => applyPreset(v)}>{label}</button>
            ))}
          </div>

          <label className="ord-sort-select">
            <span>Sort</span>
            <select
              value={`${sortConfig.key}:${sortConfig.direction}`}
              onChange={(e) => { const [key, direction] = e.target.value.split(":"); setSortConfig({ key, direction }); }}
            >
              {SORTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>

          <button
            type="button"
            className={`ord-more-filters${showMoreFilters || moreFiltersActive ? " on" : ""}`}
            aria-expanded={showMoreFilters}
            onClick={() => setShowMoreFilters(v => !v)}
          >
            Dates &amp; time{moreFiltersActive ? " •" : ""} <span aria-hidden="true">{showMoreFilters ? "▴" : "▾"}</span>
          </button>

          {filtersActive && (
            <button type="button" className="ord-clear" onClick={clearFilters}>Reset filters</button>
          )}
        </div>

        <CollapseSection collapsed={!showMoreFilters}>
          <div className="filter-bar">
            <div className="filter-groups">
              <div className="filter-group">
                <span className="filter-group-label">Date range</span>
                <div className="orders-div-group">
                  <CustomDatePicker
                    label="From"
                    value={fromDate}
                    max={toDate}
                    onChange={(s) => { setFromDate(s); setDatePreset("custom"); if (s > toDate) setToDate(s); }}
                  />
                  <CustomDatePicker
                    label="To"
                    value={toDate}
                    min={fromDate}
                    max={todayISO}
                    onChange={(s) => { setToDate(s); setDatePreset("custom"); }}
                  />
                </div>
              </div>
              <div className="filter-group">
                <span className="filter-group-label">Time of day</span>
                <TimeRangeGroup
                  from={fromTime}
                  to={toTime}
                  onChangeFrom={setFromTime}
                  onChangeTo={setToTime}
                  groupClass="orders-div-group"
                  fromLabel=""
                  toLabel=""
                  pickerLabels
                  pickerFromLabel="From"
                  pickerToLabel="To"
                />
              </div>
            </div>
          </div>
        </CollapseSection>
      </div>

      <div className="orders-table-wrapper ord-list-wrap" ref={tableWrapperRef}>
        {sortedOrders.length === 0 ? (
          <div className="ord-empty">
            <strong>
              {filtersActive ? "No order matches these filters"
                : statusFilter === "live" ? "No live orders right now"
                : statusFilter === "unpaid" ? "Nothing is waiting for payment"
                : "No orders here"}
            </strong>
            <span>
              {filtersActive ? "Try a wider period or reset the filters."
                : statusFilter === "all" ? "There are no orders in the selected period."
                : "Orders show up here as soon as they are placed."}
            </span>
            <div className="ord-empty-actions">
              {filtersActive && <button type="button" className="ord-link-btn" onClick={clearFilters}>Reset filters</button>}
              {statusFilter !== "all" && <button type="button" className="ord-link-btn" onClick={() => setStatusFilter("all")}>Show all orders</button>}
            </div>
          </div>
        ) : (
          <div className="ord-list">
            {sortedOrders.slice(0, displayLimit).map(order => {
              const orderStatus = deriveOrderStatusFromItems(order.items, order.status);
              return (
                <OrderRow
                  key={order.id}
                  order={order}
                  orderStatus={orderStatus}
                  isActive={activeOrderIds.includes(order.id)}
                  onToggle={toggleOrder}
                  onPickup={setPickupConfirm}
                  onCancelItem={cancelItemPopup.open}
                  onOptionsClick={(id) => {
                    setOpenMenuOrderId(prev => prev === id ? null : id);
                  }}
                  isMenuOpen={openMenuOrderId === order.id}
                  onMenuAction={handleMenuAction}
                  orderRefs={orderRefs}
                  navigate={navigate}
                  setAdminData={setAdminData}
                  toast={toast}
                  nowMs={nowMs}
                  kitchenManual={kitchenManual}
                />
              );
            })}
          </div>
        )}
        <InfiniteScrollLoader
          sentinelRef={sentinelRef}
          hasMore={hasMore}
        />
      </div>
      <InfiniteScrollOverlay isLoading={isLoadingMore} />
      {pickupConfirm && (
        <div
          className="pickup-overlay"
        >
          <div
            className="pickup-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Mark dish as ready?</h3>
            <p>
              <strong>{pickupConfirm?.item?.dishName}</strong> ×{pickupConfirm?.item?.qty ?? pickupConfirm?.item?.quantity} in order {pickupConfirm?.orderId} will
              move to “Ready for pickup”.
            </p>

            {pickupConfirm?.item?.notes && (
              <div className="pickup-notes">
                <strong>Notes:</strong>
                <div className="pickup-notes-text">
                  {pickupConfirm.item.notes}
                </div>
              </div>
            )}

            {!pickupConfirm?.item?.notes && (
              <div className="pickup-notes muted">
                <strong>Notes:</strong> -----
              </div>
            )}

            <div className="pickup-actions">
              <Button3D variant="cancel" onClick={() => setPickupConfirm(null)}>Not yet</Button3D>

              <Button3D onClick={() => {
                const { orderId, itemIndex } = pickupConfirm;

                setAdminData(prev => ({
                  ...prev,
                  orders: prev.orders.map(o => {
                    if (o.id !== orderId) return o;

                    const items = o.items.map((i, index) => {
                      if (index !== itemIndex) return i;

                      const now = Date.now();
                      const start = i.createdAt
                        ? new Date(i.createdAt).getTime()
                        : getCreatedTime(o);

                      const pickupStatus =
                        now - start <= SEVEN_MIN ? "on_time" : "late";

                      return {
                        ...i,
                        status: "service pickup",
                        pickupAt: new Date().toISOString(),
                        pickupStatus
                      };
                    });

                    const newStatus = deriveOrderStatusFromItems(items, o.status);

                    const updated = {
                      ...o,
                      items,
                      status: newStatus
                    };
                    persistOrder(updated);

                    return updated;
                  })
                }));

                setPickupConfirm(null);
              }}>Mark ready</Button3D>
            </div>
          </div>
        </div>
      )}

      {cancelOrderPopup.shouldRender && (
        <div
          className={`pickup-overlay ${cancelOrderPopup.animClass}`}
        >
          <div
            className={`pickup-modal ${cancelOrderPopup.animClass}`}
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Cancel order {cancelOrderPopup.data?.id}?</h3>
            <p>Are you sure you want to cancel this order? Please select a reason.</p>

            <div className="cancel-reason-options" style={{ marginTop: "10px" }}>
              {CANCEL_REASONS.map((reason, i) => (
                <div className="form-check" key={i}>
                  <input
                    className="form-check-input"
                    type="radio"
                    name="cancelOrderReason"
                    id={`cancelOrderReason-${i}`}
                    checked={cancelReasonOption === reason}
                    onChange={() => {
                      setCancelReasonOption(reason);
                      setCancelReason(reason === "Others" ? "" : reason);
                    }}
                  />
                  <label className="form-check-label" htmlFor={`cancelOrderReason-${i}`}>
                    {reason}
                  </label>
                </div>
              ))}

              {cancelReasonOption === "Others" && (
                <input
                  type="text"
                  className="cancel-reason-others-input"
                  placeholder="Enter reason (max 5 words, 100 characters)…"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(allowTextInput(cancelReason, e.target.value, 100, 5))}
                  autoFocus
                />
              )}
            </div>

            <div className="pickup-actions">
              <Button3D
                variant="cancel"
                onClick={() => {
                  cancelOrderPopup.close();
                  setCancelReasonOption("");
                  setCancelReason("");
                }}
              >
                Back
              </Button3D>

              <Button3D
                disabled={!cancelReason.trim()}
                onClick={async () => {
                  await cancelOrder(cancelOrderPopup.data, cancelReason);
                  cancelOrderPopup.close();
                  setCancelReason("");
                  setCancelReasonOption("");
                }}
              >
                Confirm Cancel
              </Button3D>
            </div>
          </div>
        </div>
      )}

      {cancelItemPopup.shouldRender && (
        <div
          className={`pickup-overlay ${cancelItemPopup.animClass}`}
        >
          <div
            className={`pickup-modal ${cancelItemPopup.animClass}`}
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Cancel Dish</h3>
            <p>
              Are you sure you want to cancel{" "}
              <strong>{cancelItemPopup.data?.item?.dishName}</strong>? Please select a reason.
            </p>

            <div className="cancel-reason-options" style={{ marginTop: "10px" }}>
              {CANCEL_REASONS.map((reason, i) => (
                <div className="form-check" key={i}>
                  <input
                    className="form-check-input"
                    type="radio"
                    name="cancelItemReason"
                    id={`cancelItemReason-${i}`}
                    checked={cancelItemReasonOption === reason}
                    onChange={() => {
                      setCancelItemReasonOption(reason);
                      setCancelItemReason(reason === "Others" ? "" : reason);
                    }}
                  />
                  <label className="form-check-label" htmlFor={`cancelItemReason-${i}`}>
                    {reason}
                  </label>
                </div>
              ))}

              {cancelItemReasonOption === "Others" && (
                <input
                  type="text"
                  className="cancel-reason-others-input"
                  placeholder="Enter reason (max 5 words, 100 characters)…"
                  value={cancelItemReason}
                  onChange={(e) => setCancelItemReason(allowTextInput(cancelItemReason, e.target.value, 100, 5))}
                  autoFocus
                />
              )}
            </div>

            <div className="pickup-actions">
              <Button3D
                variant="cancel"
                onClick={() => {
                  cancelItemPopup.close();
                  setCancelItemReason("");
                  setCancelItemReasonOption("");
                }}
              >
                Back
              </Button3D>

              <Button3D
                disabled={!cancelItemReason.trim()}
                onClick={async () => {
                  const { order, itemIndex } = cancelItemPopup.data;
                  await cancelOrderItem(order, itemIndex, cancelItemReason);
                  cancelItemPopup.close();
                  setCancelItemReason("");
                  setCancelItemReasonOption("");
                }}
              >
                Confirm Cancel
              </Button3D>
            </div>
          </div>
        </div>
      )}

      {discountPopup.shouldRender && (
        <div className={`pickup-overlay ${discountPopup.animClass}`}>
          <div
            className={`pickup-modal discount-modal ${discountPopup.animClass}`}
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Add Discount — Order {discountPopup.data?.id}</h3>
            <p>Enter a discount percentage and the reason for it.</p>

            <div className="discount-modal-fields">
              <div className="mat">
                <input
                  type="number"
                  className="mat-input"
                  min="0"
                  max="100"
                  step="0.01"
                  placeholder=" "
                  value={discountPercent}
                  onChange={(e) => {
                    let v = e.target.value;
                    if (v !== "" && Number(v) > 100) v = "100";
                    if (v !== "" && Number(v) < 0) v = "0";
                    setDiscountPercent(v);
                  }}
                  autoFocus
                />
                <label className="mat-label">Discount %</label>
                <span className="mat-bar" />
              </div>

              <input
                type="text"
                className="discount-reason-input"
                placeholder="Reason for discount (max 5 words, 100 characters)…"
                value={discountReason}
                onChange={(e) => setDiscountReason(allowTextInput(discountReason, e.target.value, 100, 5))}
              />
            </div>

            <div className="pickup-actions">
              <Button3D
                variant="cancel"
                onClick={() => {
                  discountPopup.close();
                  setDiscountPercent("");
                  setDiscountReason("");
                }}
              >
                Cancel
              </Button3D>

              <Button3D
                disabled={
                  discountPercent === "" ||
                  isNaN(Number(discountPercent)) ||
                  Number(discountPercent) <= 0 ||
                  !discountReason.trim()
                }
                onClick={async () => {
                  await applyDiscount(discountPopup.data, discountPercent, discountReason);
                  discountPopup.close();
                  setDiscountPercent("");
                  setDiscountReason("");
                }}
              >
                Apply Discount
              </Button3D>
            </div>
          </div>
        </div>
      )}

      {paymentStatusModal.shouldRender && (
        <PaymentStatusModal
          order={paymentStatusModal.data}
          isClosing={paymentStatusModal.isClosing}
          onClose={paymentStatusModal.close}
        />
      )}

      {editBillPopup.shouldRender && (
        <div className={`overlay ${editBillPopup.animClass}`}>
          <div className={`admin-modal ${editBillPopup.animClass}`} onClick={(e) => e.stopPropagation()}>
            <BillLayout
              onClose={closeAllBillOverlays}
              order={editableBill}
              editable

              splitPeople={splitPeople}
              setSplitPeople={setSplitPeople}
              splitBills={splitBills}
              setSplitBills={setSplitBills}
              applySplitAmount={applySplitAmount}
              applySplitBill={applySplitBill}
              onBillAssign={onBillAssign}

              onQtyChange={(idx, { quantity, price }) => {
                setEditableBill(prev => {
                  const q = quantity === "" ? "" : Number(quantity);
                  const p = Math.max(0, price);

                  const newItems = prev.items.map((item, i) =>
                    i === idx
                      ? {
                        ...item,
                        quantity: q,
                        price: p,
                        totalPrice: quantity === "" ? item.totalPrice : +(q * p).toFixed(2)
                      }
                      : item
                  );

                  return {
                    ...prev,
                    items: newItems
                  };
                });
              }}
            />

            <div className="admin-modal-footer">
              <Button3D variant="cancel" onClick={closeAllBillOverlays}>Cancel</Button3D>
              <Button3D
                className="modal-save-btn"
                onClick={() => {
                  const previewData = recalcOrderTotals(editableBill);

                  editBillPopup.close();
                  previewBillPopup.open(previewData);
                }}
              >
                Preview
              </Button3D>
              <Button3D className="modal-save-btn" onClick={async () => {
                try {
                  const updatedOrder = recalcOrderTotals(
                    JSON.parse(JSON.stringify(editableBill))
                  );

                  await persistOrderEverywhere(updatedOrder);

                  setAdminData(prev => ({
                    ...prev,
                    orders: prev.orders.map(o =>
                      o.id === updatedOrder.id ? updatedOrder : o
                    )
                  }));

                  closeAllBillOverlays();
                } catch (err) {
                  toast.error("Failed to save bill");
                  console.error("Save failed", err);
                }
              }}>Save</Button3D>
            </div>
          </div>
        </div>
      )}

      {previewBillPopup.shouldRender && (
        <div className={`overlay ${previewBillPopup.animClass}`}>
          <div className={`admin-modal ${previewBillPopup.animClass}`}>
            <BillLayout
              onClose={closeAllBillOverlays}
              order={previewBillPopup.data}
              onPaid={() => {
                // Payment was just confirmed via "Mark as Paid" while staff
                // had the Preview modal open with the QR showing — surface
                // the outcome immediately via the Payment Status modal
                // instead of leaving them looking at a stale QR.
                const paidOrder = previewBillPopup.data;
                closeAllBillOverlays();
                paymentStatusModal.open(paidOrder);
              }}
            />

            <div className="admin-modal-footer">
              <button
                className="modal-confirm-btn"
                onClick={() => {
                  printBill(previewBillPopup.data);
                  closeAllBillOverlays();
                }}
              >
                <span className="shadow"></span>
                <span className="edge"></span>
                <span className="front">Print</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Orders;