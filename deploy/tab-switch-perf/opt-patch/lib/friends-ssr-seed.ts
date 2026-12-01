/**
 * ZQ-164d / ZQ-176 / ZQ-178: SSR seed for ladder / 约球.
 * ZQ-176: parallel ladder+intros loopback (was sequential → stacked TTFB).
 * ZQ-178: process-local short TTL cache for ladder rows so soft-nav between
 * 约球↔排行榜 (same seed) does not re-pay ~1s loopback each tab click.
 * No DB writes — read-only loopback to the same Next API the client uses.
 */
import { cookies, headers } from "next/headers";
import { sessionCookie } from "@/lib/auth-store";
import { DEFAULT_CITY_ID } from "@/lib/cities";

const LOOPBACK = "http://127.0.0.1:43127";

/** Shared ladder rows only (not user intros). ~20s is enough for tab switching. */
const LADDER_TTL_MS = 20_000;
type LadderCache = { expires: number; cityId: string; ladderRows: unknown[] };
const ladderCache = new Map<string, LadderCache>();

async function readSessionToken(): Promise<string> {
  try {
    const jar = await cookies();
    const fromJar = jar.get(sessionCookie)?.value;
    if (fromJar) return fromJar;
  } catch {
    /* cookies() can throw in rare contexts */
  }
  try {
    const raw = (await headers()).get("cookie") || "";
    const re = new RegExp(`(?:^|;\\s*)${sessionCookie}=([^;]+)`);
    const m = raw.match(re);
    if (m?.[1]) return decodeURIComponent(m[1]);
  } catch {
    /* ignore */
  }
  return "";
}

async function apiGet(path: string, token: string): Promise<unknown | null> {
  try {
    const res = await fetch(`${LOOPBACK}${path}`, {
      headers: {
        ...(token ? { Cookie: `${sessionCookie}=${token}` } : {}),
        Host: "yqchen.blog",
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export type FriendsSsrSeed = {
  cityId: string;
  ladderRows: unknown[];
  successRecords: unknown[];
};

async function loadLadderRows(
  format: "singles" | "womens_singles",
  token: string,
): Promise<{ cityId: string; ladderRows: unknown[] }> {
  const cacheKey = format;
  const hit = ladderCache.get(cacheKey);
  if (hit && hit.expires > Date.now()) {
    return { cityId: hit.cityId, ladderRows: hit.ladderRows };
  }

  const cityIdDefault = DEFAULT_CITY_ID;
  const q = new URLSearchParams({ format, cityId: cityIdDefault });
  const ladder = (await apiGet(`/tennis/api/friends/ladder?${q}`, token)) as {
    rows?: unknown[];
  } | null;

  let cityId = cityIdDefault;
  let ladderRows: unknown[] = [];
  if (ladder && Array.isArray(ladder.rows)) {
    ladderRows = ladder.rows;
  }

  if (ladderRows.length === 0) {
    const all = (await apiGet(
      `/tennis/api/friends/ladder?format=${encodeURIComponent(format)}`,
      token,
    )) as { rows?: unknown[] } | null;
    if (all && Array.isArray(all.rows) && all.rows.length > 0) {
      ladderRows = all.rows;
      cityId = "";
    }
  }

  ladderCache.set(cacheKey, {
    expires: Date.now() + LADDER_TTL_MS,
    cityId: cityId || DEFAULT_CITY_ID,
    ladderRows,
  });
  return { cityId: cityId || DEFAULT_CITY_ID, ladderRows };
}

/**
 * Prefetch singles ladder (Wuxi → unscoped fallback) + intro success list.
 * Ladder cached briefly across requests; intros always fresh per session.
 */
export async function loadFriendsSsrSeed(
  format: "singles" | "womens_singles" = "singles",
): Promise<FriendsSsrSeed> {
  const empty: FriendsSsrSeed = {
    cityId: DEFAULT_CITY_ID,
    ladderRows: [],
    successRecords: [],
  };
  const token = await readSessionToken();

  const [ladderPart, intros] = await Promise.all([
    loadLadderRows(format, token),
    token ? apiGet("/tennis/api/friends/intros", token) : Promise.resolve(null),
  ]);

  let successRecords: unknown[] = [];
  const introsObj = intros as { success?: unknown[] } | null;
  if (introsObj && Array.isArray(introsObj.success)) {
    successRecords = introsObj.success;
  }

  if (!ladderPart.ladderRows.length && !successRecords.length && !token) {
    return empty;
  }

  return {
    cityId: ladderPart.cityId,
    ladderRows: ladderPart.ladderRows,
    successRecords,
  };
}
