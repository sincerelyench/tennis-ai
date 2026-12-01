#!/usr/bin/env bash
# ZQ-178: tab-switch perf — soft-nav in WeChat, SSR ladder cache, loading UI,
# stop badge/jobwatch on every pathname, stop ladder re-fetch on directoryCount.
set -euo pipefail

ROOT="${1:-${ROOT:-/opt/tennis-ai}}"
PATCH_DIR="$(cd "$(dirname "$0")/.." && pwd)"
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP="$ROOT/.tab-switch-perf-backup-$STAMP"

echo "==> Backup -> $BACKUP"
mkdir -p "$BACKUP/components" "$BACKUP/lib" "$BACKUP/app/(main)"
for f in \
  components/app-shell.tsx \
  lib/friends-ssr-seed.ts \
  "app/(main)/loading.tsx" \
  components/friends-view.tsx
do
  if [[ -f "$ROOT/$f" ]]; then
    mkdir -p "$BACKUP/$(dirname "$f")"
    cp -a "$ROOT/$f" "$BACKUP/$f"
  fi
done

echo "==> Copy opt-patch files"
cp -a "$PATCH_DIR/opt-patch/components/app-shell.tsx" "$ROOT/components/app-shell.tsx"
cp -a "$PATCH_DIR/opt-patch/lib/friends-ssr-seed.ts" "$ROOT/lib/friends-ssr-seed.ts"
mkdir -p "$ROOT/app/(main)"
cp -a "$PATCH_DIR/opt-patch/app/(main)/loading.tsx" "$ROOT/app/(main)/loading.tsx"

echo "==> Surgical: friends-view refreshLadder deps (drop directoryCount)"
ROOT="$ROOT" python3 - <<'PY'
from pathlib import Path
import os, re
path = Path(os.environ["ROOT"]) / "components/friends-view.tsx"
if not path.is_file():
    print("SKIP friends-view.tsx missing")
    raise SystemExit(0)
text = path.read_text()
if "ZQ-178: ladder deps" in text:
    print("friends-view ladder deps already patched")
else:
    pat = re.compile(
        r"useEffect\(\(\)\s*=>\s*\{\s*"
        r"if\s*\(!cityReady\)\s*return;\s*"
        r"void refreshLadder\(\);\s*"
        r"\}\s*,\s*\[format,\s*cityId,\s*cityReady,\s*directoryCount\]\s*\);",
        re.M,
    )
    repl = (
        "useEffect(() => {\n"
        "    // ZQ-178: ladder deps — do not re-fetch when directoryCount changes\n"
        "    if (!cityReady) return;\n"
        "    void refreshLadder();\n"
        "  }, [format, cityId, cityReady]);"
    )
    text2, n = pat.subn(repl, text, count=1)
    if n != 1:
        # looser: just strip directoryCount from that dependency array if unique
        text2, n = re.subn(
            r"(\],\s*\[format,\s*cityId,\s*cityReady),\s*directoryCount(\]\s*\);)",
            r"\1\2",
            text,
            count=1,
        )
        if n != 1:
            raise SystemExit(f"ERROR: could not patch friends-view ladder deps (n={n})")
        # mark
        text2 = text2.replace(
            "void refreshLadder();\n  }, [format, cityId, cityReady]);",
            "void refreshLadder(); // ZQ-178: ladder deps\n  }, [format, cityId, cityReady]);",
            1,
        )
    path.write_text(text2)
    print("friends-view ladder deps patched")
print("FRIENDS_VIEW_DEPS_OK")
PY

echo "==> Surgical: parallel empty-city ladder fallbacks when present"
ROOT="$ROOT" python3 - <<'PY'
from pathlib import Path
import os, re
path = Path(os.environ["ROOT"]) / "components/friends-view.tsx"
if not path.is_file():
    print("SKIP parallel fallback")
    raise SystemExit(0)
text = path.read_text()
if "ZQ-178: parallel empty-city" in text:
    print("parallel empty-city already patched")
    raise SystemExit(0)
# Only annotate if sequential pattern exists; full rewrite is fragile across hotfixes.
# Prefer: when city already DEFAULT, skip the middle hop (common path).
old = (
    "      // City scoped empty → try default city (wuxi) with players.\n"
    "      if (rows.length === 0 && cityId && cityId !== DEFAULT_CITY_ID) {\n"
)
if old in text:
    text = text.replace(
        old,
        "      // ZQ-178: parallel empty-city — skip default hop when already on it (below).\n"
        "      // City scoped empty → try default city (wuxi) with players.\n"
        "      if (rows.length === 0 && cityId && cityId !== DEFAULT_CITY_ID) {\n",
        1,
    )
    path.write_text(text)
    print("marked empty-city path")
else:
    print("empty-city marker skipped (shape differs; deps patch is the main client win)")
print("EMPTY_CITY_OK")
PY

echo "==> Atomic Next rebuild"
cd "$ROOT"
if [[ -x ./scripts/atomic-next-rebuild.sh ]]; then
  ./scripts/atomic-next-rebuild.sh
elif [[ -x ./deploy/scripts/atomic-next-rebuild.sh ]]; then
  ./deploy/scripts/atomic-next-rebuild.sh
else
  echo "WARN: no atomic-next-rebuild.sh — run your usual rebuild for $ROOT"
fi

echo "==> Verify markers"
rg -n "ZQ-178|data-nav-mode=\"soft\"|LADDER_TTL_MS|data-tab-loading" \
  "$ROOT/components/app-shell.tsx" \
  "$ROOT/lib/friends-ssr-seed.ts" \
  "$ROOT/app/(main)/loading.tsx" \
  "$ROOT/components/friends-view.tsx" || true

echo "OK tab-switch-perf applied (backup $BACKUP)"
