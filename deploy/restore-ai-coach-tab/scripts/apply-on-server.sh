#!/usr/bin/env bash
# ZQ-175: restore AI 教练 bottom tab; keep 对话指导 + 视频指导 inside coach.
# Does NOT flip SHOW_ANALYSIS_TAB (独立「分析」tab 仍可隐藏).
set -euo pipefail

ROOT="${1:-${ROOT:-/opt/tennis-ai}}"
PATCH_DIR="$(cd "$(dirname "$0")/.." && pwd)"
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP="$ROOT/.restore-ai-coach-tab-backup-$STAMP"

echo "==> Backup -> $BACKUP"
mkdir -p "$BACKUP/components"
cp -a "$ROOT/components/app-shell.tsx" "$BACKUP/components/" 2>/dev/null || true
cp -a "$ROOT/components/coach-view.tsx" "$BACKUP/components/" 2>/dev/null || true

echo "==> Patch app-shell (playerNav includes /coach) + coach-view (对话/视频指导)"
cp -a "$PATCH_DIR/opt-patch/components/app-shell.tsx" "$ROOT/components/app-shell.tsx"
cp -a "$PATCH_DIR/opt-patch/components/coach-view.tsx" "$ROOT/components/coach-view.tsx"

python3 - <<PY
from pathlib import Path
root = Path("$ROOT")
shell = (root / "components/app-shell.tsx").read_text()
coach = (root / "components/coach-view.tsx").read_text()
assert 'ZQ-175' in shell, "missing ZQ-175 marker in app-shell"
assert 'key: "coach"' in shell and 'href: "/coach"' in shell
assert "SHOW_ANALYSIS_TAB" in shell
# coach must not be filtered away with analysis
assert 'filter((item) => item.key !== "analysis")' in shell or "filter((item)=>item.key!==\"analysis\")" in shell.replace(" ", "")
assert 'key: "coach"' in shell.split("playerNavAll")[1].split("playerNav")[0]
assert "data-coach-dialog-video-tabs" in coach
assert "对话指导" in coach and "视频指导" in coach
assert "AI生成" in coach and "AI 教练" in coach
# feature flag file untouched expectation
ff = root / "lib/feature-flags.ts"
if ff.exists():
    text = ff.read_text()
    print("SHOW_ANALYSIS_TAB line:", [ln.strip() for ln in text.splitlines() if "SHOW_ANALYSIS_TAB" in ln][:3])
print("PATCH_SANITY_OK")
PY

if [[ -f "$PATCH_DIR/preview/index.html" ]]; then
  mkdir -p "$ROOT/public" /var/www/apk
  cp -a "$PATCH_DIR/preview/index.html" "$ROOT/public/restore-ai-coach-tab.html"
  cp -a "$PATCH_DIR/preview/index.html" /var/www/apk/restore-ai-coach-tab.html 2>/dev/null || true
fi
if [[ -f "$PATCH_DIR/mp-patch/RESTORE-AI-COACH-TAB-NOTE.txt" ]]; then
  mkdir -p /var/www/apk
  cp -a "$PATCH_DIR/mp-patch/RESTORE-AI-COACH-TAB-NOTE.txt" /var/www/apk/ 2>/dev/null || true
fi

echo "==> Rebuild Next"
cd "$ROOT"
if [[ -x "$ROOT/scripts/atomic-next-rebuild.sh" ]]; then
  bash "$ROOT/scripts/atomic-next-rebuild.sh"
else
  systemctl stop tennis-ai || true
  sudo -u tennis npm run build
  systemctl start tennis-ai
fi

BUILD_ID="$(cat "$ROOT/.next/BUILD_ID" 2>/dev/null || true)"
echo "BUILD_ID=${BUILD_ID:-unknown}"
echo "DONE ZQ-175 restore-ai-coach-tab"
echo "Verify: login as player → bottom nav 约球·排行榜·教练·我的 → 教练内 对话指导 + 视频指导"
