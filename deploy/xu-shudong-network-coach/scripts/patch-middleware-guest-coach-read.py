#!/usr/bin/env python3
"""ZQ-182: allow guest GET for published coaches + selected player coach.

Mirrors guest leaderboard pattern: GET/HEAD only; PUT still needs session.
Idempotent. Does not invent other public writes.
"""
from __future__ import annotations

import sys
from pathlib import Path

MARKER = "ZQ-182 guest coach read"

SNIPPET = '''
  // ZQ-182 guest coach read: published list + selected coach (GET/HEAD only).
  // PUT /api/player/coach still requires session via the /api/ gate below.
  if (
    (request.method === "GET" || request.method === "HEAD") &&
    (
      pathname === "/api/coaches" ||
      pathname === "/tennis/api/coaches" ||
      pathname === "/api/player/coach" ||
      pathname === "/tennis/api/player/coach"
    )
  ) {
    return withCors(request, NextResponse.next());
  }
'''


def main() -> int:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else "/opt/tennis-ai")
    path = root / "middleware.ts"
    if not path.exists():
        print("FAIL: middleware.ts missing", path)
        return 1
    text = path.read_text(encoding="utf-8")
    if MARKER in text or "ZQ-182 guest coach read" in text:
        print("OK already patched")
        return 0
    anchor = "  if (isGuestLeaderboard(pathname) && (request.method === \"GET\" || request.method === \"HEAD\")) {\n    return withCors(request, NextResponse.next());\n  }"
    if anchor not in text:
        # Fallback: insert before publicPaths check
        alt = "  if (publicPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {"
        if alt not in text:
            print("FAIL: no insert anchor in middleware.ts")
            return 1
        text = text.replace(alt, SNIPPET.lstrip("\n") + "\n" + alt, 1)
    else:
        text = text.replace(anchor, anchor + "\n" + SNIPPET.rstrip() + "\n", 1)
    path.write_text(text, encoding="utf-8")
    print("OK patched", path)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
