#!/usr/bin/env bash
# ZQ-186: coach bio collapse + leave-message modal (UI only; depends on ZQ-182 messages API)
# Copies components into /opt/tennis-ai. Does NOT run next build on the prod host.
set -euo pipefail

ROOT="${1:-${ROOT:-/opt/tennis-ai}}"
PATCH_DIR="$(cd "$(dirname "$0")/.." && pwd)"
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP="$ROOT/.zq-coach-message-modal-backup-$STAMP"

echo "==> Backup source -> $BACKUP"
mkdir -p "$BACKUP/components"

copy_bak() {
  local rel="$1"
  if [[ -e "$ROOT/$rel" ]]; then
    mkdir -p "$BACKUP/$(dirname "$rel")"
    cp -a "$ROOT/$rel" "$BACKUP/$rel"
  fi
}

copy_bak components/coach-view.tsx
copy_bak components/coach-chat-personas.tsx
copy_bak components/player-coach-picker.tsx

echo "==> Install opt-patch (UI components only)"
mkdir -p "$ROOT/components"
cp -a "$PATCH_DIR/opt-patch/components/coach-view.tsx" "$ROOT/components/coach-view.tsx"
cp -a "$PATCH_DIR/opt-patch/components/coach-chat-personas.tsx" "$ROOT/components/coach-chat-personas.tsx"
cp -a "$PATCH_DIR/opt-patch/components/player-coach-picker.tsx" "$ROOT/components/player-coach-picker.tsx"
chown -R tennis:tennis "$ROOT/components" 2>/dev/null || true

echo "==> Sanity markers"
python3 - <<PY
from pathlib import Path
root = Path("$ROOT")
view = (root / "components/coach-view.tsx").read_text()
personas = (root / "components/coach-chat-personas.tsx").read_text()
picker = (root / "components/player-coach-picker.tsx").read_text()
assert 'data-zq="186"' in view, "coach-view missing data-zq=186"
assert "data-coach-message-modal" in view, "coach-view missing message modal marker"
assert "open-coach-message-modal" in view, "coach-view missing modal entry"
assert "leaveStudentMessage" in view, "coach-view must still call leaveStudentMessage"
assert "appendNetworkBoard" in view, "coach-view must still use network board"
assert 'data-zq="186"' in personas, "personas missing data-zq=186"
assert "toggle-coach-bio" in personas, "personas missing bio toggle"
assert 'data-zq="186"' in picker, "picker missing data-zq=186"
assert "toggle-coach-bio" in picker, "picker missing bio toggle"
print("OK markers")
PY

echo "==> Done. Source patched at $ROOT"
echo "BACKUP=$BACKUP"
echo "NOTE: Do NOT next build on this host. Off-box build + sync .next, then restart tennis-ai."
