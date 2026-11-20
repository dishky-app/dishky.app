/**
 * SupplierPayQr.js — payment QR for one supplier, generated from the credentials on file (supplier details page).
 *   UPI ID on file            → a UPI payment QR (upi://pay …) any UPI app can scan; an optional amount / note is baked in.
 *   Account number + IFSC     → a "bank details" QR holding the transfer details as text (scanners show it; it is not a UPI payment).
 * Nothing is sent anywhere — the QR is drawn in the browser. `bank` (account number) is only available to people who can edit suppliers.
 */
import React, { useMemo, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Btn } from "../pi-shared/InvUi";

const VPA = /^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9.-]{1,63}$/;

export default function SupplierPayQr({ supplier, bank }) {
  const b = supplier.bank || {};
  const upi = (b.upi || "").trim();
  const accountNo = bank?.accountNumber || "";
  const hasBankQr = !!(accountNo && b.ifsc);
  const upiOk = VPA.test(upi);
  const [mode, setMode] = useState(upiOk ? "upi" : "bank");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const canvasRef = useRef(null);
  const payee = (b.accountName || supplier.name || "").trim();
  const amt = /^\d+(\.\d{1,2})?$/.test(amount) && Number(amount) > 0 ? Number(amount).toFixed(2) : "";

  const value = useMemo(() => {
    if (mode === "upi" && upiOk) {
      const q = [`pa=${encodeURIComponent(upi)}`, `pn=${encodeURIComponent(payee)}`, "cu=INR"];
      if (amt) q.push(`am=${amt}`);
      if (note.trim()) q.push(`tn=${encodeURIComponent(note.trim().slice(0, 50))}`);
      return `upi://pay?${q.join("&")}`;
    }
    if (mode === "bank" && hasBankQr) {
      return [`Pay to: ${payee}`, `A/C: ${accountNo}`, `IFSC: ${b.ifsc}`, b.bankName && `Bank: ${b.bankName}`, b.branch && `Branch: ${b.branch}`, amt && `Amount: INR ${amt}`, note.trim() && `Note: ${note.trim()}`].filter(Boolean).join("\n");
    }
    return "";
  }, [mode, upiOk, upi, payee, amt, note, hasBankQr, accountNo, b.ifsc, b.bankName, b.branch]);

  const download = () => {
    const c = canvasRef.current;
    if (!c) return;
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `pay-${(supplier.code || supplier.name || "supplier").toString().replace(/[^\w-]+/g, "_")}-${mode}.png`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  };

  const canUpi = upiOk, canBank = hasBankQr;
  return (
    <div className="horizontal-form-group">
      <div className="section">
        <div className="section-title"><span>Payment QR</span></div>
        {!canUpi && !canBank ? (
          <div className="inv-muted" style={{ padding: "0 0 8px" }}>
            {upi && !upiOk ? `The UPI ID “${upi}” on file is not valid. ` : ""}
            Add a UPI ID (or the bank account number and IFSC) to this supplier to generate a payment QR.
          </div>
        ) : (
          <div className="inv-qr">
            <div className="inv-qr-box">
              {value && <QRCodeCanvas ref={canvasRef} value={value} size={220} level="M" marginSize={4} bgColor="#ffffff" fgColor="#111111" />}
            </div>
            <div className="inv-qr-side">
              {canUpi && canBank && (
                <div className="filter-group">
                  <button type="button" className={`filter-pill${mode === "upi" ? " active" : ""}`} onClick={() => setMode("upi")}>UPI payment</button>
                  <button type="button" className={`filter-pill${mode === "bank" ? " active" : ""}`} onClick={() => setMode("bank")}>Bank details</button>
                </div>
              )}
              <dl className="inv-kv">
                <dt>Payee</dt><dd>{payee || "—"}</dd>
                {mode === "upi" ? <><dt>UPI ID</dt><dd>{upi}</dd></> : <><dt>Account</dt><dd>{accountNo}</dd><dt>IFSC</dt><dd>{b.ifsc}</dd>{b.bankName && <><dt>Bank</dt><dd>{b.bankName}</dd></>}</>}
              </dl>
              <div className="inv-qr-fields">
                <label>Amount (₹, optional)<input className="search-input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} placeholder="Leave blank to enter in the app" /></label>
                <label>Note (optional)<input className="search-input" value={note} maxLength={50} onChange={(e) => setNote(e.target.value)} placeholder="e.g. PO-00012" /></label>
              </div>
              {mode === "bank" && <div className="inv-hint">This QR carries the bank details as text. It is not a UPI payment code — add a UPI ID for a scan-and-pay QR.</div>}
              <div><Btn type="button" kind="plain" sm onClick={download}>Download QR</Btn></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
