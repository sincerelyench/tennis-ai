#!/usr/bin/env node
/**
 * ZQ-182: Seed real network coach 许曙东 (auth + publish profile).
 * Does NOT invent other users / matches / ladder rows.
 * Does NOT delete anyone. Specialty/achievements stay empty placeholders until Yanqing copy.
 *
 * Usage (on server, TENNIS_DATABASE_URL / .env loaded):
 *   node scripts/seed-xu-shudong.cjs [--dry-run] [--password=...] [--write-creds=path]
 */
"use strict";

const { spawnSync } = require("child_process");
const { randomBytes, scryptSync } = require("crypto");
const fs = require("fs");
const path = require("path");

const ROOT = process.env.TENNIS_ROOT || process.cwd();
const HELPER = path.join(ROOT, "scripts", "user-db-io.cjs");
const DRY = process.argv.includes("--dry-run");

const COACH_ID = "xu_shudong";
const PHONE = "13900001391";
const USERNAME = "xushudong";
const DISPLAY_NAME = "许曙东";

function argValue(prefix) {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : "";
}

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

function genPassword() {
  // Readable for Yanqing handoff; not a weak demo like 1122.
  return `Xsd${randomBytes(4).toString("hex")}!9`;
}

function runIo(args, input) {
  const result = spawnSync(process.execPath, [HELPER, ...args], {
    input,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    env: process.env,
    cwd: ROOT,
  });
  if (result.status !== 0) {
    throw new Error((result.stderr || result.stdout || "user-db-io failed").trim());
  }
  return result.stdout || "";
}

function loadAuth() {
  const raw = runIo(["load", "auth"]).trim();
  return raw ? JSON.parse(raw) : { users: {}, codes: {}, sessions: {} };
}

function saveAuth(data) {
  if (DRY) return;
  runIo(["save", "auth"], JSON.stringify(data));
}

function publishDataDir() {
  // coach-publish-store.ts reads process.cwd()/.data
  return path.join(ROOT, ".data");
}

function messagesDataDir() {
  // network-coach-messages.ts prefers TENNIS_DATA_DIR, else ./data
  return (
    String(process.env.TENNIS_DATA_DIR || "").trim() ||
    path.join(ROOT, "data")
  );
}

function loadJson(fp, fallback) {
  try {
    return JSON.parse(fs.readFileSync(fp, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJson(fp, data) {
  if (DRY) return;
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  fs.writeFileSync(fp, JSON.stringify(data, null, 2) + "\n", "utf8");
}

function main() {
  const password = argValue("--password=") || genPassword();
  const writeCreds = argValue("--write-creds=");
  const now = new Date().toISOString();

  const auth = loadAuth();
  const users = auth.users && typeof auth.users === "object" ? auth.users : {};
  auth.users = users;

  let created = !users[PHONE];
  let user = users[PHONE];
  if (!user) {
    // Prefer updating an existing same-username coach rather than inventing a second one.
    for (const [phone, other] of Object.entries(users)) {
      if (!other || typeof other !== "object") continue;
      if (String(other.username || "").toLowerCase() === USERNAME) {
        user = other;
        created = false;
        if (phone !== PHONE) {
          delete users[phone];
        }
        break;
      }
      if (String(other.displayName || "").trim() === DISPLAY_NAME && String(other.role || "") === "coach") {
        user = other;
        created = false;
        if (phone !== PHONE) {
          delete users[phone];
        }
        break;
      }
    }
  }

  if (!user) {
    user = {
      phone: PHONE,
      createdAt: now,
      role: "coach",
      displayName: DISPLAY_NAME,
      username: USERNAME,
      passwordHash: hashPassword(password),
    };
  } else {
    user.phone = PHONE;
    user.role = "coach";
    user.username = USERNAME;
    user.displayName = DISPLAY_NAME;
    user.passwordHash = hashPassword(password);
    if (!user.createdAt) user.createdAt = now;
  }
  users[PHONE] = user;

  // Drop colliding username on other accounts (never delete seed players).
  for (const [phone, other] of Object.entries(users)) {
    if (phone === PHONE || !other || typeof other !== "object") continue;
    if (String(other.username || "").toLowerCase() === USERNAME) {
      delete other.username;
    }
  }

  saveAuth(auth);

  const pubPath = path.join(publishDataDir(), "coach-publish.json");
  const msgPath = path.join(messagesDataDir(), "network-coach-messages.json");
  const pub = loadJson(pubPath, {});
  const existing = pub[COACH_ID] && typeof pub[COACH_ID] === "object" ? pub[COACH_ID] : {};
  pub[COACH_ID] = {
    ...existing,
    coachId: COACH_ID,
    displayName: DISPLAY_NAME,
    // Keep specialty/achievements empty until Yanqing copy — do not invent career stats.
    styleTagline: existing.styleTagline || "",
    specialty: existing.specialty || "",
    achievements: existing.achievements || "",
    status: "published",
    trainJob: existing.trainJob || {
      id: `train_${COACH_ID}`,
      status: "ready",
      startedAt: now,
      readyAt: now,
      progress: 100,
      note: "ZQ-182 seeded real network coach",
    },
    submittedAt: existing.submittedAt || now,
    publishedAt: existing.publishedAt || now,
    rejectedReason: null,
    libraryStrokeCount: Math.max(0, Number(existing.libraryStrokeCount || 0)),
    updatedAt: now,
    ownerPhone: PHONE,
  };
  writeJson(pubPath, pub);
  // Mirror under TENNIS_DATA_DIR when it differs (some kits read publish from there).
  const altPub = path.join(messagesDataDir(), "coach-publish.json");
  if (path.resolve(altPub) !== path.resolve(pubPath)) {
    const alt = loadJson(altPub, {});
    alt[COACH_ID] = pub[COACH_ID];
    writeJson(altPub, alt);
  }

  const msgDb = loadJson(msgPath, { byCoach: {}, coachOwners: {}, updatedAt: now });
  if (!msgDb.byCoach || typeof msgDb.byCoach !== "object") msgDb.byCoach = {};
  if (!msgDb.coachOwners || typeof msgDb.coachOwners !== "object") msgDb.coachOwners = {};
  msgDb.coachOwners[COACH_ID] = PHONE;
  msgDb.updatedAt = now;
  writeJson(msgPath, msgDb);

  const report = {
    ok: true,
    dryRun: DRY,
    created,
    coachId: COACH_ID,
    phone: PHONE,
    username: USERNAME,
    displayName: DISPLAY_NAME,
    role: "coach",
    passwordSet: true,
    specialty: pub[COACH_ID].specialty || "",
    achievements: pub[COACH_ID].achievements || "",
    publishPath: pubPath,
    messagesPath: msgPath,
  };

  if (writeCreds && !DRY) {
    fs.mkdirSync(path.dirname(writeCreds), { recursive: true });
    fs.writeFileSync(
      writeCreds,
      JSON.stringify(
        {
          coachId: COACH_ID,
          displayName: DISPLAY_NAME,
          username: USERNAME,
          phone: PHONE,
          password,
          note: "For Yanqing only — do not paste into chat.",
          createdAt: now,
        },
        null,
        2,
      ) + "\n",
      { mode: 0o600 },
    );
    report.credsPath = writeCreds;
  } else {
    report.password = password;
  }

  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
}

main();
