"use client";

/**
 * Compact coach header personas:
 * 「AI 教练」+ selectable 「真实网络教练」.
 * Empty network slot shows short 「无教练」— no style/default-persona/publish essays.
 * ZQ-182: specialty/achievements + reload after pick (fixes sticky「无教练」).
 * ZQ-186: network card collapsed = name only; expand reveals full bio.
 */

import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import {
  DEFAULT_COACH_ID,
  normalizeDisplayName,
  PLAYER_SELECTED_COACH_KEY,
} from "@/lib/coach-publish";
import { COACH_SELECTED_EVENT } from "@/lib/coach-selection";

const FAKE_NETWORK_COACH_IDS = new Set(["lin_kai", "linkai", "chen_xiao"]);
const FAKE_NETWORK_NAMES = /^(林凯教练|林凯|Coach Lin Kai|陈晓)$/i;

function isRealNetworkCoach(card: { coachId?: string; displayName?: string } | null | undefined) {
  if (!card) return false;
  const id = String(card.coachId || "").trim().toLowerCase();
  if (!id || id === "poppy" || id === "zhangqiu") return false;
  if (FAKE_NETWORK_COACH_IDS.has(id)) return false;
  const name = String(card.displayName || "").trim();
  if (!name || FAKE_NETWORK_NAMES.test(name)) return false;
  return true;
}

function splitBioLines(raw: string | undefined | null): string[] {
  return String(raw || "")
    .split(/\n+| · /)
    .map((s) => s.trim())
    .filter(Boolean);
}

export type ChatPersona = {
  id: string;
  name: string;
  kind: "zhangqiu" | "network";
  styleTagline?: string;
  specialty?: string;
  achievements?: string;
  typicalReplyWindow?: string;
};

type Locale = "zh" | "en";

type Props = {
  locale?: Locale;
  value: string;
  onChange: (id: string, persona: ChatPersona) => void;
  onOpenPicker?: () => void;
  className?: string;
};

type PublishedCard = {
  coachId: string;
  displayName: string;
  styleTagline?: string;
  specialty?: string;
  achievements?: string;
  typicalReplyWindow?: string;
};

function copy(locale: Locale) {
  if (locale === "zh") {
    return {
      myCoaches: "我的教练",
      ai: "AI 教练",
      aiSpecialty: "擅长正手、反手、发球",
      aiHint: "即时问答",
      aiOn: "对话中",
      network: "真实网络教练",
      specialtyPending: "特长待补充",
      achievementsPending: "过往成绩待补充",
      networkHint: "离线留言",
      networkOn: "留言中",
      selectCoach: "选择",
      changeCoach: "更换",
      none: "无教练",
      replyFallback: "一般 24 小时内回复",
      expandBio: "展开履历",
      collapseBio: "收起履历",
    };
  }
  return {
    myCoaches: "My coaches",
    ai: "AI Coach",
    aiSpecialty: "Forehand, backhand & serve",
    aiHint: "Instant Q&A",
    aiOn: "Chatting",
    network: "Network coach",
    specialtyPending: "Specialty pending",
    achievementsPending: "Achievements pending",
    networkHint: "Offline notes",
    networkOn: "Messaging",
    selectCoach: "Pick",
    changeCoach: "Change",
    none: "No coach",
    replyFallback: "Usually replies within 24h",
    expandBio: "Show bio",
    collapseBio: "Hide bio",
  };
}

function cardToPersona(card: PublishedCard, fallbackName: string): ChatPersona {
  return {
    id: card.coachId,
    name: normalizeDisplayName(card.displayName) || fallbackName,
    kind: "network",
    styleTagline: card.styleTagline,
    specialty: String(card.specialty || card.styleTagline || "").trim(),
    achievements: String(card.achievements || "").trim(),
    typicalReplyWindow: String(card.typicalReplyWindow || "").trim(),
  };
}

export function CoachChatPersonas({
  locale = "zh",
  value,
  onChange,
  onOpenPicker,
  className,
}: Props) {
  const t = copy(locale);
  const [network, setNetwork] = useState<ChatPersona | null>(null);
  const [networkExpanded, setNetworkExpanded] = useState(false);

  const applyCard = useCallback(
    (card: PublishedCard | null) => {
      if (card && isRealNetworkCoach(card)) {
        setNetwork(cardToPersona(card, t.network));
      } else {
        setNetwork(null);
        setNetworkExpanded(false);
      }
    },
    [t.network],
  );

  const load = useCallback(async () => {
    let selectedId = "";
    try {
      selectedId = window.localStorage.getItem(PLAYER_SELECTED_COACH_KEY) || "";
    } catch {
      /* ignore */
    }

    let card: PublishedCard | null = null;
    try {
      const selRes = await fetch("/tennis/api/player/coach", { credentials: "include" });
      if (selRes.ok) {
        const data = await selRes.json();
        selectedId = data.coachId || selectedId;
        if (data.coach) {
          card = {
            coachId: data.coach.coachId,
            displayName: normalizeDisplayName(data.coach.displayName),
            styleTagline: data.coach.styleTagline || "",
            specialty: data.coach.specialty || data.coach.styleTagline || "",
            achievements: data.coach.achievements || "",
            typicalReplyWindow: data.coach.typicalReplyWindow || "",
          };
        }
      }
    } catch {
      /* local fallback */
    }

    if (!card && selectedId && selectedId !== DEFAULT_COACH_ID && selectedId !== "poppy") {
      try {
        const listRes = await fetch("/tennis/api/coaches?published=1", {
          credentials: "include",
        });
        if (listRes.ok) {
          const data = await listRes.json();
          const list = (data.coaches || []) as PublishedCard[];
          card = list.find((c) => c.coachId === selectedId) || null;
        }
      } catch {
        /* ignore */
      }
      // Last resort: show selected id name from localStorage pick without waiting list.
      if (!card && selectedId === "xu_shudong") {
        card = {
          coachId: "xu_shudong",
          displayName: "许曙东",
          specialty: "",
          achievements: "",
          typicalReplyWindow: t.replyFallback,
        };
      }
    }

    applyCard(card);
  }, [applyCard, t.replyFallback]);

  useEffect(() => {
    void load();
    const onFocus = () => void load();
    const onSelected = (ev: Event) => {
      const detail = (ev as CustomEvent<PublishedCard | undefined>).detail;
      if (detail?.coachId) {
        applyCard(detail);
        setNetworkExpanded(false);
        try {
          window.localStorage.setItem(PLAYER_SELECTED_COACH_KEY, detail.coachId);
        } catch {
          /* ignore */
        }
      } else {
        void load();
      }
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener(COACH_SELECTED_EVENT, onSelected as EventListener);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener(COACH_SELECTED_EVENT, onSelected as EventListener);
    };
  }, [load, applyCard]);

  const zhangqiu: ChatPersona = {
    id: DEFAULT_COACH_ID,
    name: t.ai,
    kind: "zhangqiu",
  };

  const networkSlot: ChatPersona = network || {
    id: "__pick_network__",
    name: t.network,
    kind: "network",
  };

  return (
    <section
      className={cn("space-y-1.5", className)}
      data-coach-chat-personas="true"
      data-coach-header-compact="true"
      data-zq="186"
      data-network-empty={network ? undefined : "true"}
      data-network-coach-id={network?.id || undefined}
    >
      <p className="text-xs font-semibold text-muted-foreground">{t.myCoaches}</p>
      <div className="flex gap-2" role="list" data-coach-persona-row="true">
        {[zhangqiu, networkSlot].map((p) => {
          const isPickSlot = p.id === "__pick_network__";
          const selected =
            !isPickSlot &&
            (value === p.id ||
              (p.kind === "zhangqiu" &&
                (value === "poppy" || value === "zhangqiu" || !value)));
          const specialtyLines =
            p.kind === "zhangqiu"
              ? [t.aiSpecialty]
              : isPickSlot
                ? []
                : splitBioLines(p.specialty);
          const achievementLines =
            p.kind === "network" && !isPickSlot ? splitBioLines(p.achievements) : [];
          const specialtyPending =
            p.kind === "network" && !isPickSlot && specialtyLines.length === 0;
          const achievementsPending =
            p.kind === "network" && !isPickSlot && achievementLines.length === 0;
          const replyWindow =
            p.kind === "network" && !isPickSlot
              ? (p.typicalReplyWindow || "").trim() || t.replyFallback
              : "";
          const showNetworkBio = p.kind === "network" && !isPickSlot && networkExpanded;
          return (
            <div
              key={p.id}
              role="listitem"
              data-coach-id={p.id}
              data-coach-kind={p.kind}
              data-coach-selected={selected ? "true" : undefined}
              data-coach-pick-slot={isPickSlot ? "true" : undefined}
              data-coach-card-expanded={
                p.kind === "network" && !isPickSlot ? (networkExpanded ? "true" : "false") : undefined
              }
              className={cn(
                "min-w-0 flex-1 rounded-lg border px-2.5 py-2 text-left",
                selected ? "border-primary bg-primary/5" : "border-border bg-card",
              )}
            >
              <button
                type="button"
                className="w-full text-left"
                data-action="select-persona"
                onClick={() => {
                  if (isPickSlot) {
                    if (onOpenPicker) onOpenPicker();
                    else window.location.assign("/tennis/coaches");
                    return;
                  }
                  onChange(p.id, p);
                }}
              >
                <p className="truncate text-sm font-bold text-foreground" data-coach-name="true">
                  {p.kind === "zhangqiu" ? t.ai : network ? p.name : t.network}
                </p>
                {p.kind === "zhangqiu" && specialtyLines.length ? (
                  <div
                    className="mt-1 flex flex-wrap gap-1"
                    data-coach-specialty="true"
                    data-coach-cert-tags="true"
                  >
                    {specialtyLines.map((tag) => (
                      <span
                        key={tag}
                        className="rounded border border-border/80 bg-muted/50 px-1.5 py-0.5 text-[10px] leading-4 text-muted-foreground"
                        data-coach-cert-tag="true"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                ) : null}
                {p.kind === "zhangqiu" || isPickSlot ? (
                  <p className="mt-0.5 text-[11px] font-medium text-primary" data-coach-status="true">
                    {p.kind === "zhangqiu" ? (selected ? t.aiOn : t.aiHint) : t.none}
                  </p>
                ) : null}
              </button>

              {p.kind === "network" && !isPickSlot ? (
                <div className="mt-1 space-y-1" data-coach-bio-collapse="true">
                  <button
                    type="button"
                    className="text-[11px] font-semibold text-primary"
                    data-action="toggle-coach-bio"
                    aria-expanded={networkExpanded}
                    onClick={(e) => {
                      e.stopPropagation();
                      setNetworkExpanded((v) => !v);
                    }}
                  >
                    {networkExpanded ? t.collapseBio : t.expandBio}
                  </button>
                  {showNetworkBio ? (
                    <div className="space-y-1" data-coach-bio-expanded="true">
                      <p className="text-[11px] font-medium text-primary" data-coach-status="true">
                        {selected ? t.networkOn : t.networkHint}
                      </p>
                      {specialtyLines.length ? (
                        <div
                          className="flex flex-wrap gap-1"
                          data-coach-specialty="true"
                          data-coach-cert-tags="true"
                        >
                          {specialtyLines.map((tag) => (
                            <span
                              key={tag}
                              className="rounded border border-border/80 bg-muted/50 px-1.5 py-0.5 text-[10px] leading-4 text-muted-foreground"
                              data-coach-cert-tag="true"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      ) : specialtyPending ? (
                        <p
                          className="line-clamp-2 text-[11px] leading-4 text-muted-foreground"
                          data-coach-specialty="true"
                          data-placeholder="true"
                        >
                          {t.specialtyPending}
                        </p>
                      ) : null}
                      {achievementLines.length ? (
                        <ul className="space-y-0.5" data-coach-achievements="true">
                          {achievementLines.map((line) => (
                            <li
                              key={line}
                              className="text-[10px] leading-4 text-muted-foreground"
                              data-coach-achievement-line="true"
                            >
                              {line}
                            </li>
                          ))}
                        </ul>
                      ) : achievementsPending ? (
                        <p
                          className="line-clamp-2 text-[11px] leading-4 text-muted-foreground"
                          data-coach-achievements="true"
                          data-placeholder="true"
                        >
                          {t.achievementsPending}
                        </p>
                      ) : null}
                      {replyWindow ? (
                        <p
                          className="text-[10px] leading-4 text-muted-foreground"
                          data-coach-reply-window="true"
                        >
                          {replyWindow}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      {network ? (
        <div className="flex justify-end">
          <button
            type="button"
            data-action="open-coach-picker"
            className="text-[11px] font-semibold text-primary"
            onClick={() => {
              if (onOpenPicker) onOpenPicker();
              else window.location.assign("/tennis/coaches");
            }}
          >
            {t.changeCoach}
          </button>
        </div>
      ) : null}
    </section>
  );
}

export default CoachChatPersonas;
