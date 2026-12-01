#!/usr/bin/env bash
# ZQ-179: coach AI notice → footer; 视频指导 → 动作|全场 (no top fullmatch card)
set -euo pipefail

ROOT="${1:-${ROOT:-/opt/tennis-ai}}"
PATCH_DIR="$(cd "$(dirname "$0")/.." && pwd)"
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP="$ROOT/.coach-ai-footer-video-subtabs-backup-$STAMP"

echo "==> Backup source -> $BACKUP"
mkdir -p "$BACKUP/components"
if [[ -f "$ROOT/components/coach-view.tsx" ]]; then
  cp -a "$ROOT/components/coach-view.tsx" "$BACKUP/components/coach-view.tsx"
fi

echo "==> Backup .next (rollback safety)"
if [[ -d "$ROOT/.next" ]]; then
  cp -a "$ROOT/.next" "$ROOT/.next.bak-zq179-$STAMP"
  echo "NEXT_BAK=$ROOT/.next.bak-zq179-$STAMP"
fi

echo "==> Patch coach-view.tsx"
cp -a "$PATCH_DIR/opt-patch/components/coach-view.tsx" "$ROOT/components/coach-view.tsx"

ROOT="$ROOT" python3 - <<'PY'
from pathlib import Path
import os
coach = (Path(os.environ["ROOT"]) / "components/coach-view.tsx").read_text()
assert 'data-ai-notice-placement="footer"' in coach
assert "data-coach-video-subtabs" in coach
assert 'data-zq="179"' in coach
assert "/analysis/match" in coach
assert "全场视频指导" in coach
assert "动作指导" in coach
# Must NOT keep the old top-of-page standalone card title as the only entry style,
# and must not put AI notice without footer placement.
assert "SwingVision" not in coach
# Header teal notice block from ZQ-168 should be gone (footer only).
assert coach.count('data-ai-generated-notice="true"') == 1
assert 'data-ai-notice-placement="footer"' in coach
print("SANITY_OK")
PY

if [[ -f "$PATCH_DIR/mp-patch/COACH-AI-FOOTER-VIDEO-SUBTABS-NOTE.txt" ]]; then
  mkdir -p /var/www/apk
  cp -a "$PATCH_DIR/mp-patch/COACH-AI-FOOTER-VIDEO-SUBTABS-NOTE.txt" /var/www/apk/ 2>/dev/null || true
fi

echo "==> Rebuild Next (atomic if available)"
cd "$ROOT"
if [[ -x "$ROOT/scripts/atomic-next-rebuild.sh" ]]; then
  bash "$ROOT/scripts/atomic-next-rebuild.sh"
elif [[ -x "$ROOT/deploy/scripts/atomic-next-rebuild.sh" ]]; then
  bash "$ROOT/deploy/scripts/atomic-next-rebuild.sh"
else
  echo "WARN: no atomic-next-rebuild.sh — falling back to stop/build/start"
  systemctl stop tennis-ai || true
  sudo -u tennis npm run build
  systemctl start tennis-ai
fi

BUILD_ID="$(cat "$ROOT/.next/BUILD_ID" 2>/dev/null || true)"
echo "BUILD_ID=${BUILD_ID:-unknown}"
echo "DONE ZQ-179 coach-ai-footer-video-subtabs backup=$BACKUP"
echo "UI: 教练页底「AI生成」小号；视频指导 → 动作指导 | 全场视频指导 → /analysis/match"
