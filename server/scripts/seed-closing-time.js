#!/usr/bin/env node
/**
 * seed-closing-time.js — Dishky server, one-off data fix for Daily Closing
 * ----------------------------------------------------------------
 * Daily closing now records the time the restaurant was closed (`closedAt`, "HH:MM"). This gives every EXISTING closing
 * checklist that has none a realistic closing time (between 22:00 and 23:55, varied day to day, stable for a given
 * document so re-running changes nothing). Documents that already have a time are left alone.
 *
 * USAGE (from server/)
 *   node scripts/seed-closing-time.js --dry-run    report only
 *   node scripts/seed-closing-time.js              apply
 * Talks straight to MONGO_URI, across all restaurants (every `closingChecklists` collection).
 */
require("dotenv").config();

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
// 22:00 .. 23:55 in 5-minute steps, derived from the document id
const timeFor = (id) => { const slot = hash(String(id)) % 24; const mins = 22 * 60 + slot * 5; return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`; };

async function main() {
  const dry = process.argv.includes("--dry-run");
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is not set");
  const mongoose = require("mongoose");
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 8000 });
  let updated = 0, skipped = 0;
  try {
    const names = (await mongoose.connection.db.listCollections().toArray()).map((c) => c.name);
    for (const name of names.filter((n) => n === "closingChecklists" || n.endsWith("_closingChecklists"))) {
      const c = mongoose.connection.db.collection(name);
      for await (const doc of c.find({})) {
        if (typeof doc.closedAt === "string" && TIME_RE.test(doc.closedAt)) { skipped++; continue; }
        if (!dry) await c.updateOne({ _id: doc._id }, { $set: { closedAt: timeFor(doc.id || doc._id) } });
        updated++;
      }
    }
  } finally { await mongoose.disconnect(); }
  console.log(`${dry ? "[dry run] would set" : "Set"} closing time on ${updated} checklist(s); ${skipped} already had one.`);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
