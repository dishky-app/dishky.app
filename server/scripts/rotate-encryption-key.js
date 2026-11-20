#!/usr/bin/env node
/**
 * rotate-encryption-key.js — Dishky server, key-rotation script
 * ----------------------------------------------------------------
 * Re-encrypts every stored secret (payment-gateway key/webhook secrets and supplier bank account
 * numbers, for ALL restaurants) under the CURRENT SETTINGS_ENCRYPTION_KEY.
 *
 * STEPS
 *   1. In server/.env set  SETTINGS_ENCRYPTION_KEY=<new key>   (64 hex chars, e.g. `openssl rand -hex 32`)
 *      and move the old one to  SETTINGS_ENCRYPTION_KEY_PREVIOUS=<old key>
 *   2. cd server && node scripts/rotate-encryption-key.js --dry-run   (reports what would change)
 *   3. node scripts/rotate-encryption-key.js                         (re-encrypts)
 *   4. Restart the server, then remove SETTINGS_ENCRYPTION_KEY_PREVIOUS from .env.
 *
 * Safe to re-run: values already on the current key are skipped. A value that can't be read with any
 * configured key is reported and left untouched.
 */
require("dotenv").config();
const { encrypt, decrypt, needsRotation } = require("../src/core/secretBox");

// [collection, dotted path to the encrypted field]
const TARGETS = [
  ["paymentGateway", "keySecretEnc"],
  ["paymentGateway", "webhookSecretEnc"],
  ["invSuppliers", "bank.accountNumberEnc"],
];
const getPath = (o, p) => p.split(".").reduce((x, k) => (x == null ? x : x[k]), o);

async function main() {
  const dry = process.argv.includes("--dry-run");
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is not set");
  if (!process.env.SETTINGS_ENCRYPTION_KEY) throw new Error("SETTINGS_ENCRYPTION_KEY is not set");
  const mongoose = require("mongoose");
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 8000 });
  let rotated = 0, skipped = 0, failed = 0;
  try {
    const names = (await mongoose.connection.db.listCollections().toArray()).map((c) => c.name);
    for (const [coll, field] of TARGETS) {
      for (const name of names.filter((n) => n === coll || n.endsWith(`_${coll}`))) {
        const c = mongoose.connection.db.collection(name);
        for await (const doc of c.find({ [field]: { $type: "string", $ne: "" } })) {
          const blob = getPath(doc, field);
          if (!needsRotation(blob)) { skipped++; continue; }
          try {
            const next = encrypt(decrypt(blob));
            if (!dry) await c.updateOne({ _id: doc._id }, { $set: { [field]: next } });
            rotated++;
          } catch (e) {
            failed++;
            console.error(`  ! ${name} ${doc._id} ${field}: ${e.message}`);
          }
        }
      }
    }
  } finally {
    await mongoose.disconnect();
  }
  console.log(`${dry ? "[dry run] would re-encrypt" : "Re-encrypted"} ${rotated}, already current ${skipped}, unreadable ${failed}.`);
  if (failed) process.exitCode = 1;
}
main().catch((e) => { console.error(e.message); process.exit(1); });
