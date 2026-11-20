/**
 * secretBox.js — AES-256-GCM encryption for secrets stored in the database (payment-gateway keys,
 * supplier bank account numbers), with support for rotating the encryption key.
 *
 * Keys (server/.env):
 *   SETTINGS_ENCRYPTION_KEY           the CURRENT key — every new value is encrypted with it
 *   SETTINGS_ENCRYPTION_KEY_PREVIOUS  optional, comma-separated OLD keys — only used to read values
 *                                     that were encrypted before a rotation
 * A key is either 64 hex characters or any passphrase (hashed with SHA-256, as before).
 *
 * Stored format
 *   v2.<keyId>.<iv>.<tag>.<data>   keyId = first 8 hex chars of SHA-256(key), so the right key is found directly
 *   v1.<iv>.<tag>.<data>           legacy (no keyId) — still readable: current key first, then the previous ones
 *
 * To rotate: put the new key in SETTINGS_ENCRYPTION_KEY, move the old one to SETTINGS_ENCRYPTION_KEY_PREVIOUS,
 * restart, run `node scripts/rotate-encryption-key.js`, then remove the old key from SETTINGS_ENCRYPTION_KEY_PREVIOUS.
 */
const crypto = require("crypto");

function toKey(raw) {
  raw = String(raw || "").trim();
  if (!raw) return null;
  return /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, "hex") : crypto.createHash("sha256").update(raw).digest();
}
const keyIdOf = (key) => crypto.createHash("sha256").update(key).digest("hex").slice(0, 8);

function currentKey() { return toKey(process.env.SETTINGS_ENCRYPTION_KEY); }
function previousKeys() {
  return String(process.env.SETTINGS_ENCRYPTION_KEY_PREVIOUS || "").split(",").map(toKey).filter(Boolean);
}

function encrypt(plain) {
  const key = currentKey();
  if (!key) throw Object.assign(new Error("SETTINGS_ENCRYPTION_KEY is not configured on the server"), { status: 503 });
  if (!plain) return "";
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([c.update(String(plain), "utf8"), c.final()]);
  return `v2.${keyIdOf(key)}.${iv.toString("base64")}.${c.getAuthTag().toString("base64")}.${enc.toString("base64")}`;
}

function open(key, ivB64, tagB64, dataB64) {
  const d = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64"));
  d.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([d.update(Buffer.from(dataB64, "base64")), d.final()]).toString("utf8");
}

function decrypt(blob) {
  if (!blob) return "";
  const cur = currentKey();
  const keys = [cur, ...previousKeys()].filter(Boolean);
  if (!keys.length) return "";
  const parts = String(blob).split(".");
  if (parts[0] === "v2" && parts.length === 5) {
    const key = keys.find((k) => keyIdOf(k) === parts[1]);
    if (!key) throw new Error("encryption key for this value is not configured (add the old key to SETTINGS_ENCRYPTION_KEY_PREVIOUS)");
    return open(key, parts[2], parts[3], parts[4]);
  }
  if (parts[0] === "v1" && parts.length === 4) {
    let lastErr;
    for (const key of keys) {
      try { return open(key, parts[1], parts[2], parts[3]); } catch (e) { lastErr = e; }
    }
    throw lastErr;
  }
  return "";
}

/** True when a stored value should be re-encrypted (legacy format, or written with an old key). */
function needsRotation(blob) {
  if (!blob) return false;
  const cur = currentKey();
  const parts = String(blob).split(".");
  return !(cur && parts[0] === "v2" && parts[1] === keyIdOf(cur));
}

module.exports = { encrypt, decrypt, needsRotation };
