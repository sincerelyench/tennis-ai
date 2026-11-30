#!/usr/bin/env bash
# ZQ-176: guest browse (ladder/coach) + password-only login + SSR parallel + coach tab
set -euo pipefail

ROOT="${1:-${ROOT:-/opt/tennis-ai}}"
PATCH_DIR="$(cd "$(dirname "$0")/.." && pwd)"
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP="$ROOT/.guest-browse-perf-login-backup-$STAMP"

echo "==> Backup -> $BACKUP"
mkdir -p "$BACKUP/components" "$BACKUP/lib" "$BACKUP/app/guest" "$BACKUP/app/api/friends/ladder"
for f in \
  middleware.ts \
  components/app-shell.tsx \
  components/login-view.tsx \
  components/coach-view.tsx \
  lib/friends-ssr-seed.ts \
  app/guest/page.tsx \
  app/api/friends/ladder/route.ts
do
  if [[ -f "$ROOT/$f" ]]; then
    mkdir -p "$BACKUP/$(dirname "$f")"
    cp -a "$ROOT/$f" "$BACKUP/$f"
  fi
done

echo "==> Copy opt-patch files"
cp -a "$PATCH_DIR/opt-patch/middleware.ts" "$ROOT/middleware.ts"
cp -a "$PATCH_DIR/opt-patch/components/app-shell.tsx" "$ROOT/components/app-shell.tsx"
cp -a "$PATCH_DIR/opt-patch/components/login-view.tsx" "$ROOT/components/login-view.tsx"
cp -a "$PATCH_DIR/opt-patch/components/coach-view.tsx" "$ROOT/components/coach-view.tsx"
mkdir -p "$ROOT/lib" "$ROOT/app/guest"
cp -a "$PATCH_DIR/opt-patch/lib/friends-ssr-seed.ts" "$ROOT/lib/friends-ssr-seed.ts"
cp -a "$PATCH_DIR/opt-patch/app/guest/page.tsx" "$ROOT/app/guest/page.tsx"

echo "==> Surgical: allow guest GET /api/friends/ladder"
ROOT="$ROOT" python3 - <<'PY'
from pathlib import Path
import os, re
root = Path(os.environ["ROOT"])
path = root / "app/api/friends/ladder/route.ts"
text = path.read_text()
if "ZQ-176: guest ladder read" in text:
    print("ladder route already guest-readable")
else:
    new = (
        "  // ZQ-176: guest ladder read — no session required for GET browse\n"
        "  const session = token ? getSession(token, { fresh: true }) : null;\n"
        "  if (token && !session) return json(request, { error: \"Please sign in\" }, 401);"
    )
    old = (
        "  const session = getSession(token, { fresh: true });\n"
        "  if (!session) return json(request, { error: \"Please sign in\" }, 401);"
    )
    if old in text:
        text = text.replace(old, new, 1)
    else:
        pat = re.compile(
            r"const session = getSession\(token,\s*\{\s*fresh:\s*true\s*\}\);\s*"
            r"if\s*\(!session\)\s*return json\(request,\s*\{\s*error:\s*\"Please sign in\"\s*\},\s*401\);",
            re.M,
        )
        text2, n = pat.subn(new, text, count=1)
        if n != 1:
            raise SystemExit(f"ERROR: could not patch ladder route auth (n={n})")
        text = text2
    path.write_text(text)
    print("ladder route patched for guest GET")
print("LADDER_GUEST_OK")
PY

echo "==> Sanity"
ROOT="$ROOT" python3 - <<'PY'
from pathlib import Path
import os
root = Path(os.environ["ROOT"])
mw = (root/"middleware.ts").read_text()
shell = (root/"components/app-shell.tsx").read_text()
login = (root/"components/login-view.tsx").read_text()
seed = (root/"lib/friends-ssr-seed.ts").read_text()
ladder = (root/"app/api/friends/ladder/route.ts").read_text()
assert '"/ladder"' in mw and '"/coach"' in mw and '"/api/friends/ladder"' in mw
assert "GUEST_OK" in shell and 'key: "coach"' in shell
assert "password-only" in login and "modePhone" not in login
assert "Promise.all" in seed and "ZQ-176" in seed
assert "ZQ-176: guest ladder read" in ladder or "guest ladder read" in ladder
print("SANITY_OK")
PY

if [[ -f "$PATCH_DIR/mp-patch/GUEST-BROWSE-PERF-LOGIN-NOTE.txt" ]]; then
  mkdir -p /var/www/apk
  cp -a "$PATCH_DIR/mp-patch/GUEST-BROWSE-PERF-LOGIN-NOTE.txt" /var/www/apk/ 2>/dev/null || true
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
echo "DONE ZQ-176 guest-browse-perf-login backup=$BACKUP"
echo "Verify:"
echo "  1) open /tennis/ladder WITHOUT login → 200 + rows (not redirect login)"
echo "  2) login page: only 注册/登录 password (no 手机/微信)"
echo "  3) player nav: 约球·排行榜·教练·我的"
echo "  4) ladder HTML TTFB should drop vs pre-fix sequential SSR"
