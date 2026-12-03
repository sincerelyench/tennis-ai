"use client";

/**
 * Embed published-coach picker inside the Coach tab (not bottom nav).
 * Compact: no long style / default-persona / publish essays.
 * ZQ-182: forward full card (name/bio) so 真实网络教练 slot refreshes immediately.
 */
import { PlayerCoachPicker } from "@/components/player-coach-picker";
import type { PublishedCoachCard } from "@/lib/coach-selection";

type Locale = "zh" | "en";

type Props = {
  locale?: Locale;
  onSelect?: (coachId: string, card?: PublishedCoachCard) => void;
  className?: string;
};

export function CoachSelectSection({
  locale = "zh",
  onSelect,
  className,
}: Props) {
  return (
    <section
      className={className}
      data-coach-select-published="true"
      data-coach-select-compact="true"
      aria-label={locale === "zh" ? "选教练" : "Choose coach"}
    >
      <PlayerCoachPicker
        locale={locale}
        onSelect={(coachId, card) => {
          onSelect?.(coachId, card);
        }}
      />
    </section>
  );
}

export default CoachSelectSection;
