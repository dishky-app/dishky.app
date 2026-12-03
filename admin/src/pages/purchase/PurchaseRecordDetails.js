/** PurchaseRecordDetails.js — details pages of the Purchase module (suppliers, orders, receipts, returns, invoices, payments). */
import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../../api";
import { useAuth } from "../../context/AuthContext";
import RecordView from "../pi-shared/RecordView";
import FilePreviewLink from "../../components/FilePreviewLink";
import { Btn, errText } from "../pi-shared/InvUi";
import { useToast } from "../../useToast";
import { downloadInvoicePdf, downloadReceiptPdf } from "../pi-shared/docPdf";
import SupplierMemos from "./SupplierMemos";
import SupplierCredit from "./SupplierCredit";
import SupplierSummary from "./SupplierSummary";
import SupplierPayQr from "./SupplierPayQr";
import { SupplierForm } from "./Suppliers";
import { ReturnEditor, ReturnHeader, ReturnProofs } from "./ReturnProof";

export const KINDS = {
  suppliers: { api: "/inventory/suppliers", list: "/purchase/suppliers", title: "Supplier", no: "code" },
  orders: { api: "/purchase/orders", list: "/purchase/orders", title: "Purchase order", no: "poNo" },
  receipts: { api: "/receiving/grns", list: "/purchase/receipts", title: "Goods receipt", no: "grnNo" },
  returns: { api: "/receiving/returns", list: "/purchase/returns", title: "Supplier return", no: "returnNo" },
  invoices: { api: "/finance/invoices", list: "/purchase/invoices", title: "Supplier invoice", no: "docNo" },
  payments: { api: "/finance/payments", list: "/purchase/payments", title: "Supplier payment", no: "payNo" },
};

function DownloadBtn({ doc, kind }) {
  const { toast } = useToast();
  const run = () => (kind === "invoices" ? downloadInvoicePdf(doc) : downloadReceiptPdf(doc)).catch((e) => toast.error(errText(e, "Could not create the PDF")));
  return <Btn type="button" kind="plain" onClick={run}>Download PDF</Btn>;
}

/**
 * Supplier details. The full account number and the passbook copy are kept encrypted / apart from the supplier record and
 * are only returned (and audited) for people who can edit suppliers; everyone else sees the last 4 digits only.
 */
function SupplierDetails() {
  const { id } = useParams();
  const { hasModulePermission } = useAuth();
  const canSeeBank = hasModulePermission("suppliers", "write");
  const [bank, setBank] = useState(null); // { accountNumber, passbook }
  useEffect(() => {
    setBank(null);
    if (!canSeeBank) return undefined;
    let live = true;
    api.get(`/inventory/suppliers/${id}/bank`).then(({ data }) => { if (live) setBank(data); }).catch(() => {});
    return () => { live = false; };
  }, [id, canSeeBank]);

  const bankRows = (doc) => {
    const b = doc.bank || {};
    const rows = [];
    // eslint-disable-next-line react/jsx-key -- [label, value] tuples, not a rendered list
    if (bank && bank.accountNumber) rows.push(["Account number", <span className="inv-acct">{bank.accountNumber}</span>]);
    // eslint-disable-next-line react/jsx-key -- [label, value] tuples, not a rendered list
    else if (b.hasAccountNumber) rows.push(["Account number", <span className="inv-acct">{b.accountLast4 ? `•••• •••• ${b.accountLast4}` : "On file"}</span>]);
    // eslint-disable-next-line react/jsx-key -- [label, value] tuples, not a rendered list
    if (bank && bank.passbook) rows.push(["Passbook", <FilePreviewLink href={bank.passbook.data} download={bank.passbook.name} label={bank.passbook.name} />]);
    return rows.length ? { Bank: rows } : {};
  };

  return (
    <RecordView
      kind="suppliers" cfg={KINDS.suppliers} nestedExtra={bankRows} canEdit={canSeeBank}
      editor={({ doc, onClose, onSaved }) => <SupplierForm inline supplier={doc} onClose={onClose} onSaved={onSaved} />}
      extras={(doc) => <><SupplierSummary supplier={doc} /><SupplierPayQr supplier={doc} bank={bank} /><SupplierCredit supplier={doc} /><SupplierMemos supplier={doc} /></>}
    />
  );
}

/** Return details: Edit works in place (draft / rejected returns), proof files can be added at any stage. */
function ReturnDetails() {
  const { hasModulePermission } = useAuth();
  const canWriteReturns = hasModulePermission("purchaseReturns", "write");
  return (
    <RecordView
      kind="returns" cfg={KINDS.returns}
      canEdit={(d) => canWriteReturns && ["draft", "rejected"].includes(d.status)}
      editor={({ doc, onClose, onSaved }) => <ReturnEditor ret={doc} onClose={onClose} onSaved={onSaved} />}
      headerActions={(doc) => <ReturnHeader doc={doc} />}
      extras={(doc, reload) => <ReturnProofs ret={doc} onSaved={reload} canWrite={canWriteReturns} />}
    />
  );
}

export default function PurchaseRecordDetails({ kind }) {
  if (kind === "suppliers") return <SupplierDetails />;
  if (kind === "returns") return <ReturnDetails />;
  return (
    <RecordView
      kind={kind} cfg={KINDS[kind]}
      headerActions={kind === "invoices" || kind === "receipts" ? (doc) => <DownloadBtn doc={doc} kind={kind} /> : undefined}
    />
  );
}
