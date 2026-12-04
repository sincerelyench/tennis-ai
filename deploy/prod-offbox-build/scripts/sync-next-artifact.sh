#!/usr/bin/env bash
# Thin wrapper so the kit path matches README examples.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
exec bash "$HERE/../../scripts/sync-next-artifact.sh" "$@"
