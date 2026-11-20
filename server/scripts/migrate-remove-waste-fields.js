#!/usr/bin/env node
/**
 * migrate-remove-waste-fields.js — Dishky server, one-time clean-up (MongoDB)
 * ----------------------------------------------------------------
 *   1. Daily closing: removes the retired `foodWastage` field from every `closingChecklists` document.
 *   2. Waste management: the approval workflow is gone, so
 *        - entries that were REJECTED are deleted (they never counted as waste),
 *        - `status`, `reviewedBy`, `reviewedByName`, `reviewedAt`, `reviewNote` are removed from every `wasteEntries` document,
 *        - `approvalThreshold` is removed from every `wasteSettings` document.
 *
 * USAGE (from server/, same .env as the server)
 *   node scripts/migrate-remove-waste-fields.js             # every restaurant
 *   node scripts/migrate-remove-waste-fields.js --dry-run   # only count
 *   node scripts/migrate-remove-waste-fields.js --restaurant <slug>
 * Safe to run twice.
 */
require("dotenv").config();
require("../src/core/tenancy");
const mongoose = require("mongoose");
const { runInTenant, runAsPlatform } = require("../src/core/tenancy");
const { getModel } = require("../src/core/genericModel");
const { Restaurant } = require("../src/modules/platform/models");

const args = process.argv.slice(2);
const dry = args.includes("--dry-run");
const slugArg = args.includes("--restaurant") ? args[args.indexOf("--restaurant") + 1] : "";
const unset = (fields) => Object.fromEntries(fields.map((f) => [f, ""]));

async function main() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is not set");
  await mongoose.connect(process.env.MONGO_URI);
  const restaurants = await runAsPlatform(() => Restaurant.find(slugArg ? { slug: slugArg } : {}).lean());
  if (!restaurants.length) throw new Error("No restaurant found");
  for (const r of restaurants) {
    await runInTenant(r.id, async () => {
      const closing = getModel("closingChecklists"), entries = getModel("wasteEntries"), settings = getModel("wasteSettings");
      const q1 = { foodWastage: { $exists: true } };
      const q2 = { status: "rejected" };
      const q3 = { $or: ["status", "reviewedBy", "reviewedByName", "reviewedAt", "reviewNote"].map((f) => ({ [f]: { $exists: true } })) };
      const q4 = { approvalThreshold: { $exists: true } };
      const counts = [await closing.countDocuments(q1), await entries.countDocuments(q2), await entries.countDocuments(q3), await settings.countDocuments(q4)];
      console.log(`${r.slug}: closings with foodWastage ${counts[0]}, rejected waste entries ${counts[1]}, waste entries with status fields ${counts[2]}, settings with threshold ${counts[3]}`);
      if (dry) return;
      await closing.updateMany(q1, { $unset: unset(["foodWastage"]) }, { strict: false });
      await entries.deleteMany(q2);
      await entries.updateMany(q3, { $unset: unset(["status", "reviewedBy", "reviewedByName", "reviewedAt", "reviewNote"]) }, { strict: false });
      await settings.updateMany(q4, { $unset: unset(["approvalThreshold"]) }, { strict: false });
    });
  }
  console.log(dry ? "Dry run — nothing changed." : "Done.");
  await mongoose.disconnect();
}
main().catch((e) => { console.error("Migration failed:", e.message); process.exit(1); });
