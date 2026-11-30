/**
 * Temporary product flags. Flip these rather than deleting routes/UI.
 *
 * SHOW_ANALYSIS_TAB: bottom-nav 「分析」.
 * Set to true to restore the Analysis tab in the bottom nav.
 *
 * ZQ-177: bottom 「分析」 tab stays hidden by default, but 全场/比赛录制
 * remains reachable via 教练 → 全场视频分析 → /analysis/match
 * (see analysis/layout.tsx allowlist).
 */
export const SHOW_ANALYSIS_TAB = false;

/** First visible player tab when Analysis is hidden (约球). */
export const PLAYER_DEFAULT_TAB = "/friends";
