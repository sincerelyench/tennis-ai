#!/usr/bin/env bash
# Canonical off-box apply: sync a completed .next tree to prod and restart tennis-ai.
# Usage:
#   bash deploy/scripts/sync-next-artifact.sh --from /path/to/.next [--root /opt/tennis-ai]
#   bash deploy/scripts/sync-next-artifact.sh --from /path/to/next.tgz [--root /opt/tennis-ai]
set -euo pipefail

ROOT="/opt/tennis-ai"
FROM=""
KEEP_ONE_SNAPSHOT="${KEEP_ONE_SNAPSHOT:-1}"

usage() {
  sed -n '2,6p' "$0"
  exit 2
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --from) FROM="${2:-}"; shift 2 ;;
    --root) ROOT="${2:-}"; shift 2 ;;
    -h|--help) usage ;;
    *) echo "unknown arg: $1" >&2; usage ;;
  esac
done

[[ -n "$FROM" ]] || usage
[[ -e "$FROM" ]] || { echo "missing --from $FROM" >&2; exit 1; }

if pgrep -af 'next build|npm run build' >/dev/null 2>&1; then
  echo "REFUSED: build already running on this host; will not swap .next" >&2
  pgrep -af 'next build|npm run build' >&2 || true
  exit 76
fi

STAMP="$(date +%Y%m%d-%H%M%S)"
STAGE="$ROOT/.next.incoming-$STAMP"
SNAP=""

cleanup_stage() {
  rm -rf "$STAGE" 2>/dev/null || true
}
trap cleanup_stage EXIT

echo "==> Stage artifact into $STAGE"
rm -rf "$STAGE"
mkdir -p "$STAGE"

if [[ -f "$FROM" && "$FROM" == *.tgz || -f "$FROM" && "$FROM" == *.tar.gz ]]; then
  tar -xzf "$FROM" -C "$STAGE"
  # accept either tarball root = .next contents, or a top-level .next/ dir
  if [[ -d "$STAGE/.next" ]]; then
    mv "$STAGE/.next" "$STAGE.__next"
    rm -rf "$STAGE"
    mv "$STAGE.__next" "$STAGE"
  fi
elif [[ -d "$FROM" ]]; then
  # rsync prefers; fall back to cp -a
  if command -v rsync >/dev/null 2>&1; then
    rsync -a --delete "$FROM"/ "$STAGE"/
  else
    cp -a "$FROM"/. "$STAGE"/
  fi
else
  echo "unsupported --from $FROM (need .next dir or .tgz)" >&2
  exit 1
fi

[[ -f "$STAGE/BUILD_ID" ]] || {
  echo "REFUSED: staged tree has no BUILD_ID (incomplete build)" >&2
  exit 1
}

echo "==> Staged BUILD_ID=$(cat "$STAGE/BUILD_ID")"

if [[ -d "$ROOT/.next" && -f "$ROOT/.next/BUILD_ID" && "$KEEP_ONE_SNAPSHOT" == "1" ]]; then
  SNAP="$ROOT/.next.known-good-$STAMP"
  echo "==> Keep ONE known-good snapshot -> $SNAP"
  # Move (not full tree duplicate when possible) then leave only this snapshot name.
  mv "$ROOT/.next" "$SNAP"
else
  rm -rf "$ROOT/.next"
fi

mv "$STAGE" "$ROOT/.next"
trap - EXIT
chown -R tennis:tennis "$ROOT/.next" 2>/dev/null || true

echo "==> Restart tennis-ai"
systemctl restart tennis-ai
sleep 2
systemctl is-active tennis-ai

BUILD_ID="$(cat "$ROOT/.next/BUILD_ID")"
echo "BUILD_ID=$BUILD_ID"

code="$(curl -sS -o /dev/null -w '%{http_code}' -L http://127.0.0.1:43127/tennis/ || true)"
echo "local_/tennis=$code"

if [[ "$code" == "200" && -n "$SNAP" ]]; then
  echo "==> Site 200 — you may purge older .next.bak* / .corrupt* / .half-failed* (keep this known-good if desired)"
  echo "    bash deploy/prod-offbox-build/scripts/cleanup-next-leftovers.sh --root $ROOT --keep $SNAP"
fi
