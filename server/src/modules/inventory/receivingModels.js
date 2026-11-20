/**
 * receivingModels.js — goods receipt notes and supplier returns (Phase 3).
 *
 * A GRN line splits what was delivered into accepted + quarantined + rejected.
 * Only accepted and quarantined quantities enter stock; rejected goods never do.
 * PO "received" quantities are DERIVED from posted GRNs and dispatched returns, never incremented.
 */
const mongoose = require("mongoose");
const { Schema } = mongoose;
const { newId } = require("./models");

const opts = { timestamps: true, versionKey: false };
const hist = new Schema({ action: String, by: String, byName: String, at: { type: Date, default: Date.now }, comment: { type: String, default: "" }, toStatus: String }, { _id: false });

const grnLine = new Schema(
  {
    itemId: String, itemName: String, sku: String, unit: String, // base unit
    orderedMilli: { type: Number, default: 0 }, // PO line quantity at receipt time (informational)
    deliveredMilli: Number, acceptedMilli: { type: Number, default: 0 }, quarantinedMilli: { type: Number, default: 0 }, rejectedMilli: { type: Number, default: 0 },
    locationId: String, batchNo: { type: String, default: "" }, mfgDate: { type: Date, default: null }, expiryDate: { type: Date, default: null },
    unitCostMicro: { type: Number, default: 0 }, // from the PO line: net of discount, before GST
    checks: { type: Schema.Types.Mixed, default: {} }, // { packagingOk, labelOk, qualityOk, tempC }
    reason: { type: String, default: "" }, // required when anything is rejected or quarantined
    remarks: { type: String, default: "" },
  },
  { _id: false }
);
const GRN_STATUS = ["draft", "posting", "posted", "cancelled"];
const grnSchema = new Schema(
  {
    id: { type: String, unique: true, default: () => newId("grn") },
    grnNo: { type: String, unique: true, required: true },
    venueId: { type: String, required: true },
    poId: { type: String, required: true, index: true },
    poNo: String, supplierId: String, supplierName: String,
    receivedDate: { type: Date, default: Date.now },
    deliveryNoteNo: { type: String, default: "" }, supplierInvoiceNo: { type: String, default: "" }, vehicleNo: { type: String, default: "" },
    receivedBy: String, receivedByName: String,
    notes: { type: String, default: "", maxlength: 2000 },
    lines: { type: [grnLine], default: [] },
    status: { type: String, enum: GRN_STATUS, default: "draft" },
    postedAt: { type: Date, default: null },
    onTime: { type: Boolean, default: null }, // receivedDate <= PO expected date, set when posted
    history: { type: [hist], default: [] },
  },
  opts
);
grnSchema.index({ venueId: 1, status: 1, createdAt: -1 });
grnSchema.index({ supplierId: 1, status: 1 });
const Grn = mongoose.model("InvGrn", grnSchema, "invGrns");

const retLine = new Schema(
  {
    itemId: String, itemName: String, unit: String, qtyMilli: Number,
    source: { type: String, enum: ["stock", "quarantine", "rejected_at_gate"] },
    locationId: { type: String, default: "" }, batchNo: { type: String, default: "" },
    grnId: { type: String, default: null }, // required for rejected_at_gate
    unitCostMicro: { type: Number, default: 0 }, valuePaise: { type: Number, default: 0 },
    reopenPo: { type: Boolean, default: false }, // the returned quantity becomes outstanding on the PO again
    reason: { type: String, default: "" },
  },
  { _id: false }
);
const RETURN_STATUS = ["draft", "pending_approval", "approved", "rejected", "dispatched", "credited", "cancelled"];
const retSchema = new Schema(
  {
    id: { type: String, unique: true, default: () => newId("ret") },
    returnNo: { type: String, unique: true, required: true },
    venueId: { type: String, required: true },
    supplierId: { type: String, required: true }, supplierName: String,
    poId: { type: String, default: null }, poNo: { type: String, default: "" },
    reasonCategory: { type: String, enum: ["damaged", "expired", "quality", "wrong_item", "short_shelf_life", "excess", "other"], default: "quality" },
    returnReason: { type: String, default: "", maxlength: 1000 }, // free-text explanation of why the goods are going back
    notes: { type: String, default: "", maxlength: 2000 },
    lines: { type: [retLine], default: [] },
    // proof of the return (photos of the goods, dispatch slip …) as base64 data URLs, kept in detail responses only
    proofs: { type: [new Schema({ name: String, type: String, data: String }, { _id: false })], default: [] },
    totalPaise: { type: Number, default: 0 },
    status: { type: String, enum: RETURN_STATUS, default: "draft" },
    createdBy: String, createdByName: String,
    dispatchedAt: { type: Date, default: null }, vehicleNo: { type: String, default: "" },
    appliedInvoiceId: { type: String, default: null }, // supplier invoice this credit note was set against
    creditNoteNo: { type: String, default: "" }, creditAmountPaise: { type: Number, default: 0 }, creditDate: { type: Date, default: null },
    history: { type: [hist], default: [] },
  },
  opts
);
retSchema.index({ venueId: 1, status: 1, createdAt: -1 });
retSchema.index({ poId: 1 });
const SupplierReturn = mongoose.model("InvSupplierReturn", retSchema, "invSupplierReturns");

/* ── Supplier memos ───────────────────────────────────────────────
 * A memo is the written record of anything that needs to be settled with a supplier outside the normal PO → GRN → invoice
 * flow: a debit note (we deduct from what we owe), a credit note received, a price or quantity dispute, a quality complaint,
 * a late delivery, a billing error, or a plain note. It can point at the order, receipt, invoice or return it is about,
 * carries the amount claimed and finally the amount settled, and keeps a discussion trail (comments + status changes).
 * It never moves stock or books a payment by itself: it is the paper trail that the finance step refers to. */
const MEMO_TYPES = ["debit_note", "credit_note", "price_dispute", "quantity_dispute", "quality_complaint", "late_delivery", "billing_error", "contract_note", "general"];
const MEMO_STATUS = ["open", "under_review", "awaiting_supplier", "resolved", "closed", "cancelled"];
const MEMO_PRIORITY = ["low", "normal", "high", "urgent"];
const MEMO_SETTLEMENT = ["credit_note", "debit_note", "refund", "replacement", "price_adjustment", "payment_adjustment", "no_action"];
const memoSchema = new Schema(
  {
    id: { type: String, unique: true, default: () => newId("smo") },
    memoNo: { type: String, unique: true, required: true },
    venueId: { type: String, required: true },
    supplierId: { type: String, required: true }, supplierName: String,
    memoType: { type: String, enum: MEMO_TYPES, default: "general" },
    subject: { type: String, required: true, maxlength: 200 },
    description: { type: String, default: "", maxlength: 4000 },
    priority: { type: String, enum: MEMO_PRIORITY, default: "normal" },
    status: { type: String, enum: MEMO_STATUS, default: "open" },
    incidentDate: { type: Date, default: null }, dueDate: { type: Date, default: null },
    // documents this memo is about (all optional; they must belong to the memo's supplier)
    poId: { type: String, default: null }, poNo: { type: String, default: "" },
    grnId: { type: String, default: null }, grnNo: { type: String, default: "" },
    invoiceId: { type: String, default: null }, invoiceNo: { type: String, default: "" },
    returnId: { type: String, default: null }, returnNo: { type: String, default: "" },
    supplierRef: { type: String, default: "" }, // the supplier's own memo / ticket / credit note number
    supplierContact: { type: String, default: "" },
    claimAmountPaise: { type: Number, default: 0, min: 0 }, // what we claim (or, for a credit note, what the supplier offers)
    ownerName: { type: String, default: "" }, // person following the matter up
    // resolution
    resolution: { type: String, default: "", maxlength: 2000 },
    settlementMode: { type: String, enum: [...MEMO_SETTLEMENT, ""], default: "" },
    settledAmountPaise: { type: Number, default: 0, min: 0 },
    settlementRef: { type: String, default: "" },
    resolvedAt: { type: Date, default: null }, closedAt: { type: Date, default: null },
    createdBy: String, createdByName: String,
    history: { type: [hist], default: [] }, // actions: created, edited, comment, status changes, resolved
  },
  opts
);
memoSchema.index({ venueId: 1, status: 1, createdAt: -1 });
memoSchema.index({ supplierId: 1, createdAt: -1 });
const SupplierMemo = mongoose.model("InvSupplierMemo", memoSchema, "invSupplierMemos");

module.exports = { Grn, GRN_STATUS, SupplierReturn, RETURN_STATUS, SupplierMemo, MEMO_TYPES, MEMO_STATUS, MEMO_PRIORITY, MEMO_SETTLEMENT };
