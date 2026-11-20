#!/usr/bin/env node
/**
 * remove-milli-paise-fields.js — Dishky server, one-time data conversion (MongoDB)
 * ----------------------------------------------------------------
 * The purchase / inventory / supplier / finance modules used to store quantities and money as scaled integers:
 *      quantities  ...Milli  (thousandths of the base unit)   1.250 kg  -> qtyMilli = 1250
 *      unit costs  ...Micro  (millionths of a rupee)          ₹0.125    -> unitCostMicro = 125000
 *      money       ...Paise  (hundredths of a rupee)          ₹12.50    -> amountPaise = 1250
 * This script turns every such field into a plain decimal under the name without the suffix:
 *      qtyMilli: 1250 -> qty: 1.25      unitCostMicro: 125000 -> unitCost: 0.125      amountPaise: 1250 -> amount: 12.5
 * It walks every collection, every restaurant, and nested arrays / objects (order lines, batches, ledger rows …).
 *
 * !! Run it ONLY together with the server code that reads the plain decimal names. With the old server code the app
 * !! would stop finding quantities and amounts. Take a backup first (--backup does it for you, see below).
 *
 * USAGE (from server/, same .env as the server: MONGO_URI)
 *   node scripts/remove-milli-paise-fields.js                 # DRY RUN: only reports what would change
 *   node scripts/remove-milli-paise-fields.js --apply         # converts the data
 *   node scripts/remove-milli-paise-fields.js --apply --backup   # first copies every changed document into
 *                                                               # "<collection>__pre_decimal_backup", then converts
 *   node scripts/remove-milli-paise-fields.js --uri <mongo-uri>  # use another database (e.g. a test copy)
 *
 * Safe to run twice: documents without suffixed fields are skipped. If a document already has a field with the plain
 * name, the converted value replaces it (they held the same value) and the script reports it as a "clash".
 */
const SCALE = { Milli: [1000, 3], Micro: [1000000, 6], Paise: [100, 2] };
const KEY = /^([A-Za-z_][A-Za-z0-9_]*?)(Milli|Micro|Paise)$/;

const round = (n, digits) => Number(Number(n).toFixed(digits));

/** Returns { value, changed, clashes } — a converted deep copy of any JSON-like value. */
function convert(value, path = "", stats = { fields: 0, clashes: [] }) {
  if (Array.isArray(value)) {
    let changed = false;
    const out = value.map((v, i) => { const r = convert(v, `${path}[${i}]`, stats); changed = changed || r.changed; return r.value; });
    return { value: out, changed, stats };
  }
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const out = {};
    let changed = false;
    for (const [k, v] of Object.entries(value)) {
      const m = KEY.exec(k);
      if (m && (typeof v === "number" || v === null)) {
        const [factor, digits] = SCALE[m[2]];
        const base = m[1];
        if (Object.prototype.hasOwnProperty.call(value, base) && !(base in out && out[base] === round(v / factor, digits))) {
          if (JSON.stringify(value[base]) !== JSON.stringify(v === null ? null : round(v / factor, digits))) stats.clashes.push(`${path}.${base}`);
        }
        out[base] = v === null ? null : round(v / factor, digits);
        stats.fields++; changed = true;
        continue;
      }
      if (Object.prototype.hasOwnProperty.call(value, k) && out[k] !== undefined && KEY.test(k) === false && k in out) continue; // converted value already wrote this key
      const r = convert(v, path ? `${path}.${k}` : k, stats);
      if (!(k in out)) out[k] = r.value;
      changed = changed || r.changed;
    }
    return { value: out, changed, stats };
  }
  return { value, changed: false, stats };
}

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes("--apply");
  const backup = args.includes("--backup");
  const uriArg = args.includes("--uri") ? args[args.indexOf("--uri") + 1] : "";
  require("dotenv").config();
  const uri = uriArg || process.env.MONGO_URI;
  if (!uri) throw new Error("MONGO_URI is not set (or pass --uri)");
  const mongoose = require("mongoose");
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  const db = mongoose.connection.db;
  let totalDocs = 0, totalFields = 0;
  const clashes = [];
  try {
    const names = (await db.listCollections().toArray()).map((c) => c.name).filter((n) => !n.startsWith("system.") && !n.endsWith("__pre_decimal_backup"));
    for (const name of names) {
      const coll = db.collection(name);
      let docs = 0, fields = 0;
      for await (const doc of coll.find({})) {
        const { _id, ...rest } = doc;
        const stats = { fields: 0, clashes: [] };
        const r = convert(rest, "", stats);
        if (!r.changed) continue;
        docs++; fields += stats.fields;
        stats.clashes.forEach((c) => clashes.push(`${name} ${String(_id)} ${c}`));
        if (!apply) continue;
        if (backup) await db.collection(`${name}__pre_decimal_backup`).updateOne({ _id }, { $setOnInsert: doc }, { upsert: true });
        // replace the document with the converted one (suffixed keys are gone, plain keys are set)
        await coll.replaceOne({ _id }, { _id, ...r.value });
      }
      if (docs) console.log(`${name.padEnd(34)} ${apply ? "converted" : "would convert"} ${String(docs).padStart(6)} document(s), ${fields} field(s)`);
      totalDocs += docs; totalFields += fields;
      // indexes that still mention a suffixed field
      for (const ix of await coll.indexes().catch(() => [])) {
        if (Object.keys(ix.key || {}).some((k) => KEY.test(k.split(".").pop()))) console.log(`  ! index "${ix.name}" on ${name} uses ${Object.keys(ix.key).join(", ")} — drop / recreate it after the server update`);
      }
    }
  } finally {
    await mongoose.disconnect();
  }
  if (clashes.length) { console.log(`\n${clashes.length} clash(es) (a plain-named field already existed with another value; the converted value won):`); clashes.slice(0, 30).forEach((c) => console.log("  " + c)); }
  console.log(totalDocs ? `\n${apply ? "Converted" : "Would convert"} ${totalDocs} document(s), ${totalFields} field(s).${apply ? "" : "  Nothing was changed — add --apply to convert."}` : "\nNothing to convert.");
}

if (require.main === module) main().catch((e) => { console.error(`\n✗ ${e.message}`); process.exitCode = 1; });
module.exports = { convert };
