/**
 * PaymentDetails.js  —  Dishky Admin Panel
 * Single payment record detail view. Read-only — status here reflects
 * whatever Razorpay's webhook has reported (see server/payments.js);
 * there's no manual "mark as paid" action any more. Follows the same
 * shared details-page shell (details-container/details-header/section)
 * used by DishDetails.js and the events details pages, and the same
 * "use navigate-state data immediately, fetch only as a refresh/
 * fallback" pattern used by MemoDetails.js.
 */

import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";

import { QRCodeSVG } from "qrcode.react";
import api from "../api";
import { formatDisplayDate } from "../App";
import { useToast } from "../useToast";
import Button3D from "../components/Button3D";
import PageLoader from "../components/PageLoader";

import "./Payments.css";
import { goBack } from "../utils/goBack";

const STATUS_BADGE_CLASS = {
  PENDING: "pay-status-pending",
  PAID: "pay-status-paid",
  FAILED: "pay-status-failed",
};

const inr = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const PaymentDetails = () => {
  const { paymentId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const paymentFromState = location.state?.payment || null;

  const [payment, setPayment] = useState(paymentFromState);
  const [isLoading, setIsLoading] = useState(!paymentFromState);
  const [notFound, setNotFound] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.get(`/payments/${paymentId}`);
      setPayment(res.data);
    } catch (err) {
      if (err?.response?.status === 404) setNotFound(true);
      else {
        console.error("Failed to load payment:", err);
        toast.error("Failed to load payment");
      }
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentId]);

  useEffect(() => {
    if (paymentFromState && paymentFromState.id === paymentId) {
      setPayment(paymentFromState);
      setIsLoading(false);
      return;
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentId]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await api.post(`/payments/${paymentId}/sync`, {}, { silent: true });
      setPayment(res.data);
      toast.success(`Synced with Razorpay${res.data.gatewayStatus ? ` — ${res.data.gatewayStatus}` : ""}`);
    } catch (e) {
      toast.error((e && e.response && e.response.data && e.response.data.error) || "Could not sync with Razorpay");
    } finally {
      setRefreshing(false);
    }
  };

  if (isLoading) {
    return <div className="details-container"><PageLoader fill label="Loading payment…" /></div>;
  }
  if (notFound || !payment) {
    return (
      <div className="details-container">
        <div className="details-header">
          <button className="back-btn" onClick={() => goBack(navigate, "/payments")} />
          <h2>Payment Not Found</h2>
        </div>
      </div>
    );
  }

  return (
    <div className="details-container">
      {/* HEADER */}
      <div className="details-header">
        <button type="button" className="back-btn" onClick={() => navigate(-1)}></button>
        <h2>{payment.id}</h2>
        <span className={`pay-status-badge ${STATUS_BADGE_CLASS[payment.status] || ""}`}>
          {payment.status}
        </span>
        <Button3D variant="cancel" onClick={handleRefresh} disabled={refreshing}>
          {refreshing ? "Syncing…" : "Sync with Razorpay"}
        </Button3D>
      </div>

      <div className="details-body">

        {payment.status === "FAILED" && (
          <div className="section">
            <div className="section-title"><span>Why it failed</span></div>
            <div className="pay-details-failure-box">
              <b>{payment.failureReason || payment.errorDescription || "Payment failed"}</b>
              {payment.errorDescription && payment.errorDescription !== payment.failureReason && <div>{payment.errorDescription}</div>}
              <div className="pay-fail-meta">
                {[["Error code", payment.errorCode], ["Source", payment.errorSource], ["Step", payment.errorStep], ["Reason", payment.errorReason], ["Closed because", payment.closeReason]].filter(([, v]) => v).map(([k, v]) => <span key={k}>{k}: <b>{v}</b></span>)}
              </div>
            </div>
          </div>
        )}

        <div className="section">
          <div className="section-title"><span>Transaction</span></div>
          <div className="pay-grid">
            {[
              ["Transaction ID (Razorpay payment)", payment.razorpayPaymentId, true],
              ["Reference ID (UPI RRN)", payment.referenceId, true],
              ["UPI transaction ID", payment.upiTransactionId, true],
              [payment.source === "link" ? "Payment link ID" : "QR code ID", payment.razorpayQrId, true],
              ["Razorpay order ID", payment.razorpayOrderId, true],
              ["Payment record", payment.id, true],
              ["Restaurant order", payment.orderId ? `${payment.orderId}${payment.billNo ? ` — Bill ${payment.billNo}` : ""}` : null],
              ["Status", payment.status],
              ["Gateway status", payment.gatewayStatus],
              ["Amount", inr(payment.amount)],
              ["Razorpay fee", payment.fee != null ? inr(payment.fee) : null],
              ["GST on fee", payment.tax != null ? inr(payment.tax) : null],
              ["Net settled", payment.status === "PAID" && payment.fee != null ? inr(payment.amount - payment.fee - (payment.tax || 0) - (payment.amountRefunded || 0)) : null],
              ["Refunded", payment.amountRefunded ? inr(payment.amountRefunded) : null],
              ["Refund status", payment.refundStatus],
              ["Method", payment.method ? payment.method.toUpperCase() : null],
              ["Payer VPA", payment.vpa],
              ["Bank", payment.bank],
              ["Wallet", payment.wallet],
              ["Card", payment.cardNetwork ? `${payment.cardNetwork} ••${payment.cardLast4 || ""}` : null],
              ["Payer phone", payment.contact],
              ["Payer email", payment.email],
              ["International", payment.international ? "Yes" : null],
              ["Created", formatDisplayDate(payment.createdAt)],
              ["Recorded by Razorpay", payment.gatewayCreatedAt ? new Date(payment.gatewayCreatedAt).toLocaleString("en-IN") : null],
              ["Paid / confirmed", payment.confirmedAt ? new Date(payment.confirmedAt).toLocaleString("en-IN") : null],
              ["QR / link expires", payment.expiresAt ? new Date(payment.expiresAt).toLocaleString("en-IN") : null],
              ["Last synced", payment.lastSyncedAt ? new Date(payment.lastSyncedAt).toLocaleString("en-IN") : null],
            ].filter(([, v]) => v !== null && v !== undefined && v !== "" && v !== "—").map(([k, v, mono]) => (
              <div className="pay-field" key={k}><span>{k}</span><p className={mono ? "pay-details-mono" : ""}>{v}</p></div>
            ))}
          </div>
        </div>

        {(payment.events || []).length > 0 && (
          <div className="section">
            <div className="section-title"><span>Timeline</span></div>
            <ol className="pay-timeline">
              {[...payment.events].reverse().map((e, i) => (
                <li key={`${e.event}-${e.at}-${i}`}>
                  <b>{e.event.replace(/[._]/g, " ")}</b>{e.status && <span className={`pay-status-badge ${STATUS_BADGE_CLASS[e.status] || ""}`}>{e.status}</span>}
                  {e.note && <span className="pay-tl-note">{e.note}</span>}
                  <small>{new Date(e.at).toLocaleString("en-IN")}</small>
                </li>
              ))}
            </ol>
          </div>
        )}

        {payment.status === "PENDING" && (payment.qrImageUrl || payment.qrImageContent) && (
          <div className="section">
            <div className="section-title"><span>UPI QR Code</span></div>
            <div className="pay-details-qr-wrap">
              {payment.qrImageUrl
                ? <img src={payment.qrImageUrl} alt="UPI QR code" className="pay-details-qr-img" />
                : <QRCodeSVG value={payment.qrImageContent} size={200} />}
              <p style={{ color: "#666", fontSize: 13 }}>Waiting for the customer to scan and pay.</p>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default PaymentDetails;
