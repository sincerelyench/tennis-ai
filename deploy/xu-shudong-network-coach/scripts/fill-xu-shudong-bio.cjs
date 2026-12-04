#!/usr/bin/env node
/**
 * ZQ-182: Fill 许曙东 specialty + achievements.
 * Default: --from-kit (Yanqing screenshot verbatim in xu-shudong-bio.json).
 *
 * Usage:
 *   node scripts/fill-xu-shudong-bio.cjs [--from-kit] [--dry-run]
 *   node scripts/fill-xu-shudong-bio.cjs --specialty='…' --achievements='…' [--dry-run]
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = process.env.TENNIS_ROOT || process.cwd();
const COACH_ID = "xu_shudong";
const DRY = process.argv.includes("--dry-run");
const FROM_KIT =
  process.argv.includes("--from-kit") ||
  (!process.argv.some((a) => a.startsWith("--specialty=")) &&
    !process.argv.some((a) => a.startsWith("--achievements=")));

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

function loadKitBio() {
  const candidates = [
    path.join(__dirname, "xu-shudong-bio.json"),
    path.join(ROOT, "scripts", "xu-shudong-bio.json"),
  ];
  for (const fp of candidates) {
    if (!fs.existsSync(fp)) continue;
    const raw = JSON.parse(fs.readFileSync(fp, "utf8"));
    const tags = Array.isArray(raw.certTags) ? raw.certTags.map(String) : [];
    const ach = Array.isArray(raw.achievements) ? raw.achievements.map(String) : [];
    if (!tags.length || !ach.length) continue;
    return {
      specialty: tags.join("\n"),
      achievements: ach.join("\n"),
      styleTagline: tags.join(" · "),
      typicalReplyWindow: String(raw.typicalReplyWindow || "一般 24 小时内回复").trim(),
      path: fp,
    };
  }
  throw new Error("Missing xu-shudong-bio.json");
}

function main() {
  let specialty = argValue("--specialty=");
  let achievements = argValue("--achievements=");
  let styleTagline = "";
  let typicalReplyWindow = argValue("--typicalReplyWindow=");
  let source = "cli";
  if (FROM_KIT) {
    const bio = loadKitBio();
    specialty = bio.specialty;
    achievements = bio.achievements;
    styleTagline = bio.styleTagline;
    typicalReplyWindow = bio.typicalReplyWindow || typicalReplyWindow;
    source = bio.path;
  }
  if (!specialty && !achievements) {
    throw new Error("Provide --from-kit or --specialty= / --achievements=");
  }
  if (!styleTagline && specialty) {
    styleTagline = specialty.split(/\n+/).map((s) => s.trim()).filter(Boolean).join(" · ");
  }

  const paths = publishPaths();
  const updated = [];
  for (const pubPath of paths) {
    if (!fs.existsSync(pubPath)) continue;
    const pub = JSON.parse(fs.readFileSync(pubPath, "utf8"));
    if (!pub[COACH_ID]) continue;
    if (specialty) pub[COACH_ID].specialty = specialty.slice(0, 400);
    if (achievements) pub[COACH_ID].achievements = achievements.slice(0, 1200);
    if (styleTagline) pub[COACH_ID].styleTagline = styleTagline.slice(0, 400);
    if (typicalReplyWindow) {
      pub[COACH_ID].typicalReplyWindow = typicalReplyWindow.slice(0, 80);
    }
    pub[COACH_ID].displayName = pub[COACH_ID].displayName || "许曙东";
    pub[COACH_ID].updatedAt = new Date().toISOString();
    if (!DRY) {
      fs.writeFileSync(pubPath, JSON.stringify(pub, null, 2) + "\n", "utf8");
    }
    updated.push({
      path: pubPath,
      specialty: pub[COACH_ID].specialty || "",
      achievements: pub[COACH_ID].achievements || "",
      styleTagline: pub[COACH_ID].styleTagline || "",
      typicalReplyWindow: pub[COACH_ID].typicalReplyWindow || "",
    });
  }
  if (!updated.length) throw new Error("Missing xu_shudong publish profile — run seed first");
  process.stdout.write(
    JSON.stringify(
      { ok: true, dryRun: DRY, coachId: COACH_ID, source, updated },
      null,
      2,
    ) + "\n",
  );
}

main();
