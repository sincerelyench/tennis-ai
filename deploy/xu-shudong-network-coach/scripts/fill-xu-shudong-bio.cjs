#!/usr/bin/env node
/**
 * ZQ-182: Fill 许曙东 specialty + achievements after Yanqing provides copy.
 * Usage:
 *   node scripts/fill-xu-shudong-bio.cjs --specialty='…' --achievements='…' [--dry-run]
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = process.env.TENNIS_ROOT || process.cwd();
const COACH_ID = "xu_shudong";
const DRY = process.argv.includes("--dry-run");

function argValue(prefix) {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : "";
}

function publishPaths() {
  const primary = path.join(ROOT, ".data", "coach-publish.json");
  const altDir =
    String(process.env.TENNIS_DATA_DIR || "").trim() || path.join(ROOT, "data");
  const alt = path.join(altDir, "coach-publish.json");
  return path.resolve(primary) === path.resolve(alt) ? [primary] : [primary, alt];
}

function main() {
  const specialty = argValue("--specialty=");
  const achievements = argValue("--achievements=");
  if (!specialty && !achievements) {
    throw new Error("Provide --specialty= and/or --achievements=");
  }
  const paths = publishPaths();
  const updated = [];
  for (const pubPath of paths) {
    if (!fs.existsSync(pubPath)) continue;
    const pub = JSON.parse(fs.readFileSync(pubPath, "utf8"));
    if (!pub[COACH_ID]) continue;
    if (specialty) pub[COACH_ID].specialty = specialty.slice(0, 200);
    if (achievements) pub[COACH_ID].achievements = achievements.slice(0, 500);
    if (specialty) pub[COACH_ID].styleTagline = specialty.slice(0, 200);
    pub[COACH_ID].updatedAt = new Date().toISOString();
    if (!DRY) {
      fs.writeFileSync(pubPath, JSON.stringify(pub, null, 2) + "\n", "utf8");
    }
    updated.push({
      path: pubPath,
      specialty: pub[COACH_ID].specialty || "",
      achievements: pub[COACH_ID].achievements || "",
    });
  }
  if (!updated.length) throw new Error("Missing xu_shudong publish profile");
  process.stdout.write(
    JSON.stringify({ ok: true, dryRun: DRY, coachId: COACH_ID, updated }, null, 2) +
      "\n",
  );
}

main();
