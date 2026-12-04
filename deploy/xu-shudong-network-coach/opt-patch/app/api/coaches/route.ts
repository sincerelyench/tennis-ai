import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_COACH_NAME_ZH, normalizeDisplayName } from "@/lib/coach-publish";
import { getProfile, listPublished } from "@/lib/coach-publish-store";

export const runtime = "nodejs";

const FAKE_NETWORK_COACH_IDS = new Set(["lin_kai", "linkai", "chen_xiao"]);
const FAKE_NETWORK_NAMES = /^(林凯教练|林凯|Coach Lin Kai|陈晓)$/i;

function isRealPublishedCoach(p: {
  coachId?: string;
  displayName?: string;
}): boolean {
  const id = String(p.coachId || "").trim().toLowerCase();
  if (!id || id === "poppy" || id === "zhangqiu") return false;
  if (FAKE_NETWORK_COACH_IDS.has(id)) return false;
  const name = String(p.displayName || "").trim();
  if (!name || FAKE_NETWORK_NAMES.test(name)) return false;
  return true;
}

function publicCoach(p: {
  coachId: string;
  displayName: string;
  styleTagline?: string;
  specialty?: string;
  achievements?: string;
  typicalReplyWindow?: string;
  status?: string;
  publishedAt: string | null;
  libraryStrokeCount: number;
}) {
  const specialty =
    String(p.specialty || "").trim() || String(p.styleTagline || "").trim();
  return {
    coachId: p.coachId,
    displayName: normalizeDisplayName(p.displayName) || DEFAULT_COACH_NAME_ZH,
    styleTagline: p.styleTagline || "",
    specialty,
    achievements: String(p.achievements || "").trim(),
    typicalReplyWindow: String(p.typicalReplyWindow || "").trim(),
    status: p.status,
    publishedAt: p.publishedAt,
    libraryStrokeCount: p.libraryStrokeCount,
  };
}

/**
 * GET /api/coaches?published=1 — list real network coaches players may select.
 * GET /api/coaches?coachId=… — one profile (any status; for coach workspace).
 */
export async function GET(req: NextRequest) {
  try {
    const coachId = req.nextUrl.searchParams.get("coachId");
    if (coachId?.trim()) {
      const profile = await getProfile(coachId.trim());
      return NextResponse.json({
        ok: true,
        coach: publicCoach(profile),
        profile,
      });
    }

    const publishedOnly = req.nextUrl.searchParams.get("published") !== "0";
    const list = publishedOnly ? await listPublished() : [];
    const coaches = list.filter(isRealPublishedCoach).map(publicCoach);

    return NextResponse.json({
      ok: true,
      coaches,
      empty: coaches.length === 0,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to list coaches", detail: String(err) },
      { status: 500 },
    );
  }
}
