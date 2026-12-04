"use client";

import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_COACH_ID,
  DEFAULT_COACH_NAME_ZH,
  writeSelectedCoachClient,
} from "@/lib/coach-publish";
import {
  COACH_SELECTED_EVENT,
  isRealNetworkCoachCard,
  type PublishedCoachCard,
} from "@/lib/coach-selection";

type Locale = "zh" | "en";

type Props = {
  locale?: Locale;
  onSelect?: (coachId: string, card: PublishedCoachCard) => void;
};

function splitBioLines(raw: string | undefined | null): string[] {
  return String(raw || "")
    .split(/\n+| · /)
    .map((s) => s.trim())
    .filter(Boolean);
}

function copy(locale: Locale) {
  if (locale === "zh") {
    return {
      title: "真实网络教练",
      lead: "选择一位真人教练。随时留言提问或上传视频，教练离线回复（非实时）。",
      brand: "涨球乐",
      empty: "暂无真实网络教练。",
      loading: "加载教练…",
      error: "加载失败，请重试。",
      retry: "重试",
      selected: "当前选用",
      pick: "选用",
      specialtyPending: "特长待补充",
      achievementsPending: "过往成绩待补充",
      certLabel: "认证",
      achLabel: "成绩",
      replyLabel: "一般回复时间",
      replyFallback: "一般 24 小时内回复",
      expandBio: "展开履历",
      collapseBio: "收起履历",
    };
  }
  return {
    title: "Network coaches",
    lead: "Pick a human coach. Ask anytime or upload video; they reply offline (not realtime).",
    brand: "涨球乐",
    empty: "No network coaches yet.",
    loading: "Loading coaches…",
    error: "Could not load. Try again.",
    retry: "Retry",
    selected: "Selected",
    pick: "Select",
    specialtyPending: "Specialty pending",
    achievementsPending: "Achievements pending",
    certLabel: "Credentials",
    achLabel: "Results",
    replyLabel: "Typical reply window",
    replyFallback: "Usually replies within 24h",
    expandBio: "Show bio",
    collapseBio: "Hide bio",
  };
}

export function PlayerCoachPicker({ locale = "zh", onSelect }: Props) {
  const t = copy(locale);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [coaches, setCoaches] = useState<PublishedCoachCard[]>([]);
  const [selectedId, setSelectedId] = useState(DEFAULT_COACH_ID);
  const [errMsg, setErrMsg] = useState("");
  const [busyId, setBusyId] = useState("");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    setPhase("loading");
    setErrMsg("");
    try {
      const [listRes, selRes] = await Promise.all([
        fetch("/tennis/api/coaches?published=1", { credentials: "include" }),
        fetch("/tennis/api/player/coach", { credentials: "include" }),
      ]);
      let list: PublishedCoachCard[] = [];
      if (listRes.ok) {
        const data = await listRes.json();
        list = ((data.coaches || []) as PublishedCoachCard[])
          .map((c) => ({
            ...c,
            specialty: String(c.specialty || c.styleTagline || "").trim(),
            achievements: String(c.achievements || "").trim(),
            typicalReplyWindow: String(c.typicalReplyWindow || "").trim(),
          }))
          .filter(isRealNetworkCoachCard);
      }
      let sel = DEFAULT_COACH_ID;
      if (selRes.ok) {
        const data = await selRes.json();
        sel = data.coachId || DEFAULT_COACH_ID;
      } else {
        sel = window.localStorage.getItem("tennis-player-selected-coach-v1") || DEFAULT_COACH_ID;
      }
      setCoaches(list);
      setSelectedId(sel);
      setPhase("ready");
    } catch (e) {
      setErrMsg(String(e));
      setPhase("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function pick(card: PublishedCoachCard) {
    setBusyId(card.coachId);
    try {
      const res = await fetch("/tennis/api/player/coach", {
        method: "PUT",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ coachId: card.coachId }),
      });
      writeSelectedCoachClient(card.coachId);
      if (!res.ok && res.status !== 409) {
        /* still keep local selection */
      }
      setSelectedId(card.coachId);
      try {
        window.dispatchEvent(new CustomEvent(COACH_SELECTED_EVENT, { detail: card }));
      } catch {
        /* ignore */
      }
      onSelect?.(card.coachId, card);
    } finally {
      setBusyId("");
    }
  }

  function toggleExpand(coachId: string) {
    setExpandedIds((prev) => ({ ...prev, [coachId]: !prev[coachId] }));
  }

  if (phase === "loading") {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-4" data-coach-picker="loading">
        <p className="text-sm text-muted-foreground">{t.loading}</p>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="mx-auto w-full max-w-md space-y-2 px-4 py-4" data-coach-picker="error">
        <p className="text-sm text-destructive">{t.error}</p>
        {errMsg ? <p className="text-xs text-muted-foreground">{errMsg}</p> : null}
        <button
          type="button"
          className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
          onClick={() => void load()}
        >
          {t.retry}
        </button>
      </div>
    );
  }

  return (
    <div
      className="mx-auto w-full max-w-md space-y-4 px-4 py-4"
      data-coach-picker="true"
      data-zq="186"
    >
      <header className="space-y-1">
        <p className="text-xs font-semibold text-primary">{t.brand}</p>
        <h1 className="text-xl font-bold">{t.title}</h1>
        <p className="text-sm leading-5 text-muted-foreground">{t.lead}</p>
      </header>

      {coaches.length === 0 ? (
        <p
          className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground"
          data-empty="true"
        >
          {t.empty}
        </p>
      ) : (
        <ul className="space-y-2" role="list" data-real-network-coach-list="true">
          {coaches.map((c) => {
            const on = c.coachId === selectedId;
            const expanded = Boolean(expandedIds[c.coachId]);
            const certTags = splitBioLines(c.specialty);
            const achievementLines = splitBioLines(c.achievements);
            return (
              <li
                key={c.coachId}
                data-coach-id={c.coachId}
                data-selected={on ? "1" : "0"}
                data-coach-card-expanded={expanded ? "true" : "false"}
                className={
                  "rounded-lg border p-3 " +
                  (on ? "border-primary bg-primary/5" : "border-border bg-card")
                }
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <p className="truncate text-base font-bold" data-coach-name="true">
                      {c.displayName || DEFAULT_COACH_NAME_ZH}
                    </p>
                    {on ? <p className="text-xs text-primary">{t.selected}</p> : null}
                    <button
                      type="button"
                      className="text-[11px] font-semibold text-primary"
                      data-action="toggle-coach-bio"
                      aria-expanded={expanded}
                      onClick={() => toggleExpand(c.coachId)}
                    >
                      {expanded ? t.collapseBio : t.expandBio}
                    </button>
                    {expanded ? (
                      <div className="space-y-2 pt-1" data-coach-bio-expanded="true">
                        <div data-coach-specialty="true" data-coach-cert-tags="true">
                          <p className="text-[11px] font-semibold text-muted-foreground">
                            {t.certLabel}
                          </p>
                          {certTags.length ? (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {certTags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded border border-border/80 bg-muted/50 px-1.5 py-0.5 text-[11px] leading-4 text-foreground"
                                  data-coach-cert-tag="true"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-1 text-sm text-muted-foreground" data-placeholder="true">
                              {t.specialtyPending}
                            </p>
                          )}
                        </div>
                        <div data-coach-achievements="true">
                          <p className="text-[11px] font-semibold text-muted-foreground">
                            {t.achLabel}
                          </p>
                          {achievementLines.length ? (
                            <ul className="mt-1 space-y-1">
                              {achievementLines.map((line) => (
                                <li
                                  key={line}
                                  className="text-xs leading-5 text-muted-foreground"
                                  data-coach-achievement-line="true"
                                >
                                  {line}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="mt-1 text-xs text-muted-foreground" data-placeholder="true">
                              {t.achievementsPending}
                            </p>
                          )}
                        </div>
                        <p
                          className="text-[11px] leading-4 text-muted-foreground"
                          data-coach-reply-window="true"
                        >
                          <span className="font-semibold text-muted-foreground">
                            {t.replyLabel}：
                          </span>
                          {(c.typicalReplyWindow || "").trim() || t.replyFallback}
                        </p>
                      </div>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    data-action="select-coach"
                    disabled={on || busyId === c.coachId}
                    className="shrink-0 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-40"
                    onClick={() => void pick(c)}
                  >
                    {on ? t.selected : t.pick}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default PlayerCoachPicker;
