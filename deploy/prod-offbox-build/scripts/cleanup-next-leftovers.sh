#!/usr/bin/env bash
# One-shot cleanup of historical .next leftovers on prod (ZQ-183).
# NEVER deletes the live .next. Prefer keeping ONE known-good snapshot until /tennis is 200.
#
# Usage (SSH when the box is healthy enough):
#   bash cleanup-next-leftovers.sh --root /opt/tennis-ai
#   bash cleanup-next-leftovers.sh --root /opt/tennis-ai --keep /opt/tennis-ai/.next.known-good-YYYYMMDD
#   bash cleanup-next-leftovers.sh --root /opt/tennis-ai --dry-run
set -euo pipefail

ROOT="/opt/tennis-ai"
KEEP=""
DRY_RUN=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --root) ROOT="${2:-}"; shift 2 ;;
    --keep) KEEP="${2:-}"; shift 2 ;;
    --dry-run) DRY_RUN=1; shift ;;
    *) echo "unknown arg: $1" >&2; exit 2 ;;
  esac
done

LIVE="$ROOT/.next"
[[ -d "$ROOT" ]] || { echo "missing root $ROOT" >&2; exit 1; }

if [[ -z "$KEEP" ]]; then
  # Auto-pick one complete snapshot (has BUILD_ID). Prefer .next.known-good* over
  # .next.bak*; then newest BUILD_ID mtime; never pick corrupt/half-failed/incoming.
  KEEP="$(
    {
      find "$ROOT" -maxdepth 1 -type d -name '.next.known-good*' 2>/dev/null
      find "$ROOT" -maxdepth 1 -type d -name '.next.bak*' 2>/dev/null
    } | while read -r d; do
          [[ -f "$d/BUILD_ID" ]] || continue
          # rank: known-good=2, bak=1; then BUILD_ID mtime
          rank=1
          [[ "$(basename "$d")" == .next.known-good* ]] && rank=2
          mtime="$(stat -c %Y "$d/BUILD_ID" 2>/dev/null || echo 0)"
          printf '%s\t%s\t%s\n' "$rank" "$mtime" "$d"
        done \
      | sort -t $'\t' -k1,1nr -k2,2nr \
      | head -1 \
      | cut -f3-
  )"
fi

echo "LIVE=$LIVE"
echo "KEEP=${KEEP:-"(none — will still refuse to delete live .next)"}"

shopt -s nullglob
targets=(
  "$ROOT"/.next.bak*
  "$ROOT"/.next.corrupt*
  "$ROOT"/.next.half-failed*
  "$ROOT"/.next.known-good*
  "$ROOT"/.next.incoming*
)
shopt -u nullglob

for path in "${targets[@]}"; do
  [[ -e "$path" ]] || continue
  if [[ "$path" == "$LIVE" || "$path" == "$LIVE/"* ]]; then
    echo "SKIP live $path"
    continue
  fi
  if [[ -n "$KEEP" && ( "$path" == "$KEEP" || "$path" == "$KEEP/"* ) ]]; then
    echo "KEEP $path"
    continue
  fi
  if [[ "$DRY_RUN" == "1" ]]; then
    echo "DRY-RUN rm -rf $path"
  else
    echo "rm -rf $path"
    rm -rf "$path"
  fi
done

echo "DONE (live .next untouched)"
