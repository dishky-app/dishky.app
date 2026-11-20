/**
 * gatewayCredentials.js — each restaurant's OWN Razorpay credentials for
 * collecting customers' UPI payments.
 *
 * In a multi-tenant product the money must land in the restaurant's account,
 * never Dishky's, so these are per-restaurant settings, stored encrypted
 * (AES-256-GCM, key from SETTINGS_ENCRYPTION_KEY — see core/secretBox.js, which also covers key rotation). Platform-owned ("internal")
 * restaurants such as the original Dishky may fall back to the server's
 * RAZORPAY_* environment variables.
 *
 * Distinct from billing/razorpay.js, which is Dishky charging restaurant
 * owners for their subscription.
 */
const crypto = require("crypto");
const { encrypt, decrypt } = require("../../core/secretBox");
const mongoose = require("mongoose");
const Razorpay = require("razorpay");
const { currentTenantId } = require("../../core/tenancy");

const schema = new mongoose.Schema(
  {
    id: { type: String, default: "singleton", unique: true },
    keyId: { type: String, default: "" },
    keySecretEnc: { type: String, default: "" },
    webhookSecretEnc: { type: String, default: "" },
    updatedBy: { type: String, default: null },
  },
  { timestamps: true, versionKey: false }
);
const PaymentGateway = mongoose.models.PaymentGateway || mongoose.model("PaymentGateway", schema, "paymentGateway");

/** { keyId, keySecret, webhookSecret, source } for the CURRENT tenant, or null. */
async function getCredentials({ allowEnvFallback }) {
  if (!currentTenantId()) return null;
  const doc = await PaymentGateway.findOne({ id: "singleton" }).lean();
  if (doc && doc.keyId && doc.keySecretEnc) {
    try {
      return { keyId: doc.keyId, keySecret: decrypt(doc.keySecretEnc), webhookSecret: decrypt(doc.webhookSecretEnc), source: "restaurant" };
    } catch (e) {
      console.error("[gateway] could not decrypt stored credentials:", e.message);
      return null;
    }
  }
  if (allowEnvFallback && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    return {
      keyId: process.env.RAZORPAY_KEY_ID, keySecret: process.env.RAZORPAY_KEY_SECRET,
      webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || "", source: "environment",
    };
  }
  return null;
}

const clients = new Map();
function clientFor(creds) {
  const k = `${creds.keyId}:${crypto.createHash("sha256").update(creds.keySecret).digest("hex").slice(0, 12)}`;
  if (!clients.has(k)) clients.set(k, new Razorpay({ key_id: creds.keyId, key_secret: creds.keySecret }));
  return clients.get(k);
}

/** Asks Razorpay to accept these keys (a harmless read). Throws a 400 only when Razorpay explicitly rejects them. */
async function verifyKeys(keyId, keySecret) {
  try {
    await new Razorpay({ key_id: keyId, key_secret: keySecret }).payments.all({ count: 1 });
  } catch (e) {
    const status = e && (e.statusCode || e.status);
    if (status === 401) {
      throw Object.assign(new Error("Razorpay rejected these keys (authentication failed). Check that the Key ID and Key Secret are from the same Razorpay account and mode (test or live), and that nothing else was pasted in."), { status: 400 });
    }
    // network trouble / other Razorpay errors: don't block saving; QR creation will surface any real problem
  }
}

async function saveCredentials({ keyId, keySecret, webhookSecret, adminId }) {
  const set = { keyId: String(keyId || "").trim(), updatedBy: adminId || null };
  if (!set.keyId) throw Object.assign(new Error("Key ID is required"), { status: 400 });
  if (!/^rzp_(test|live)_[A-Za-z0-9]+$/.test(set.keyId)) {
    throw Object.assign(new Error("That doesn't look like a Razorpay Key ID. It starts with rzp_test_ or rzp_live_ (Razorpay Dashboard → Account & Settings → API Keys)."), { status: 400 });
  }
  const existing = await PaymentGateway.findOne({ id: "singleton" }).lean();
  const secret = String(keySecret || "").trim();
  if (!secret && (!existing || !existing.keySecretEnc)) throw Object.assign(new Error("Key secret is required"), { status: 400 });
  await verifyKeys(set.keyId, secret || decrypt(existing.keySecretEnc));
  if (secret) set.keySecretEnc = encrypt(secret);
  const hook = String(webhookSecret || "").trim();
  if (hook) set.webhookSecretEnc = encrypt(hook);
  await PaymentGateway.findOneAndUpdate({ id: "singleton" }, { $set: set }, { upsert: true });
}

async function describe() {
  const doc = await PaymentGateway.findOne({ id: "singleton" }).lean();
  return {
    configured: !!(doc && doc.keyId && doc.keySecretEnc),
    keyId: doc ? doc.keyId : "",
    hasKeySecret: !!(doc && doc.keySecretEnc),
    hasWebhookSecret: !!(doc && doc.webhookSecretEnc),
  };
}

module.exports = { getCredentials, clientFor, saveCredentials, describe, PaymentGateway, encrypt, decrypt };
