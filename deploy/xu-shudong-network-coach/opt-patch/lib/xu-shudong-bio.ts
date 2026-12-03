/**
 * ZQ-182 · 许曙东 bio — Yanqing screenshot verbatim. Do not invent extras.
 */

export const XU_SHUDONG_COACH_ID = "xu_shudong";
export const XU_SHUDONG_DISPLAY_NAME = "许曙东";

/** 认证/特点 tags (screenshot). */
export const XU_SHUDONG_CERT_TAGS = [
  "GPTCA B级教练员认证",
  "国家职业资格认证",
  "PTR成人网球教练认证",
] as const;

/** 成绩 lines (screenshot). */
export const XU_SHUDONG_ACHIEVEMENTS = [
  "无锡业余网球公开赛甲组月赛 单双打冠军",
  "ITF MT400 MS30组 男单亚军",
  "江苏省第九届全民健身运动会男单季军",
  "第14届市运动会网球团体冠军",
  "常州市第十届江苏郭氏“高炉家”杯慈善网球赛 青年男双冠军",
] as const;

/** Offline reply expectation shown under network coach messaging. */
export const XU_SHUDONG_TYPICAL_REPLY_WINDOW = "一般 24 小时内回复";

/** Stored in publish profile.specialty (newline-joined tags). */
export function xuShudongSpecialtyText(): string {
  return XU_SHUDONG_CERT_TAGS.join("\n");
}

/** Stored in publish profile.achievements (newline-joined). */
export function xuShudongAchievementsText(): string {
  return XU_SHUDONG_ACHIEVEMENTS.join("\n");
}

/** styleTagline for older clients that only show one blurb. */
export function xuShudongStyleTagline(): string {
  return XU_SHUDONG_CERT_TAGS.join(" · ");
}
