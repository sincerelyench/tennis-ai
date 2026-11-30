#!/usr/bin/env bash
# ZQ-177: restore 教练 bottom tab + 全场视频分析 entry (比赛录制 /analysis/match)
set -euo pipefail

ROOT="${1:-${ROOT:-/opt/tennis-ai}}"
PATCH_DIR="$(cd "$(dirname "$0")/.." && pwd)"
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP="$ROOT/.web-coach-fullmatch-analysis-backup-$STAMP"

echo "==> Backup -> $BACKUP"
mkdir -p "$BACKUP/components" "$BACKUP/lib" "$BACKUP/app/(main)/analysis"
for f in \
  components/app-shell.tsx \
  components/coach-view.tsx \
  lib/feature-flags.ts \
  "app/(main)/analysis/layout.tsx"
do
  if [[ -f "$ROOT/$f" ]]; then
    mkdir -p "$BACKUP/$(dirname "$f")"
    cp -a "$ROOT/$f" "$BACKUP/$f"
  fi
done

echo "==> Patch app-shell (教练 tab) + coach-view (全场入口) + analysis layout allowlist"
cp -a "$PATCH_DIR/opt-patch/components/app-shell.tsx" "$ROOT/components/app-shell.tsx"
cp -a "$PATCH_DIR/opt-patch/components/coach-view.tsx" "$ROOT/components/coach-view.tsx"
mkdir -p "$ROOT/lib" "$ROOT/app/(main)/analysis"
cp -a "$PATCH_DIR/opt-patch/lib/feature-flags.ts" "$ROOT/lib/feature-flags.ts"
cp -a "$PATCH_DIR/opt-patch/app/(main)/analysis/layout.tsx" "$ROOT/app/(main)/analysis/layout.tsx"

ROOT="$ROOT" python3 - <<'PY'
from pathlib import Path
import os
root = Path(os.environ["ROOT"])
shell = (root / "components/app-shell.tsx").read_text()
coach = (root / "components/coach-view.tsx").read_text()
flags = (root / "lib/feature-flags.ts").read_text()
layout = (root / "app/(main)/analysis/layout.tsx").read_text()
assert 'key: "coach"' in shell and 'href: "/coach"' in shell
assert "data-coach-fullmatch-entry" in coach and "/analysis/match" in coach
assert "全场视频分析" in coach
assert "SHOW_ANALYSIS_TAB = false" in flags
assert "allowMatch" in layout or "/analysis/match" in layout
print("SANITY_OK")
PY

if [[ -f "$PATCH_DIR/mp-patch/WEB-COACH-FULLMATCH-NOTE.txt" ]]; then
  mkdir -p /var/www/apk
  cp -a "$PATCH_DIR/mp-patch/WEB-COACH-FULLMATCH-NOTE.txt" /var/www/apk/ 2>/dev/null || true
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
echo "DONE ZQ-177 web-coach-fullmatch-analysis backup=$BACKUP"
echo "UI: 底栏「教练」→ 顶部卡片「全场视频分析」→ /tennis/analysis/match（比赛录制）"
echo "    教练内仍有：对话指导 + 视频指导（挥拍）"
