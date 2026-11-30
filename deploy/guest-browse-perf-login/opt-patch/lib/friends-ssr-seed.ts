/**
 * ZQ-164d / ZQ-176: SSR seed for ladder / 约球.
 * ZQ-176: parallel ladder+intros loopback (was sequential → stacked TTFB).
 * No DB writes — read-only loopback to the same Next API the client uses.
 */
import { cookies, headers } from "next/headers";
import { sessionCookie } from "@/lib/auth-store";
import { DEFAULT_CITY_ID } from "@/lib/cities";

const LOOPBACK = "http://127.0.0.1:43127";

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

/**
 * Prefetch singles ladder (Wuxi → unscoped fallback) + intro success list.
 * Ladder + intros run in parallel; unscoped fallback only if Wuxi empty.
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
  // ZQ-176: guests can still SSR-seed ladder (public GET).
  const cityIdDefault = DEFAULT_CITY_ID;
  const q = new URLSearchParams({ format, cityId: cityIdDefault });

  const ladderPath = `/tennis/api/friends/ladder?${q}`;
  const introsPath = "/tennis/api/friends/intros";

  // Parallel: was await ladder then await intros (TTFB stacked).
  const [ladder, intros] = await Promise.all([
    apiGet(ladderPath, token),
    token ? apiGet(introsPath, token) : Promise.resolve(null),
  ]);

  let cityId = cityIdDefault;
  let ladderRows: unknown[] = [];
  const ladderObj = ladder as { rows?: unknown[] } | null;
  if (ladderObj && Array.isArray(ladderObj.rows)) {
    ladderRows = ladderObj.rows;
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

  let successRecords: unknown[] = [];
  const introsObj = intros as { success?: unknown[] } | null;
  if (introsObj && Array.isArray(introsObj.success)) {
    successRecords = introsObj.success;
  }

  return { cityId: cityId || DEFAULT_CITY_ID, ladderRows, successRecords };
}
