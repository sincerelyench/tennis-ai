#!/usr/bin/env python3
"""Set package.json build script to heap-capped next build (ZQ-183)."""
from __future__ import annotations

import json
import sys
from pathlib import Path

BUILD = "NODE_OPTIONS='--max-old-space-size=1536' next build"


def main() -> int:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else "/opt/tennis-ai")
    path = root / "package.json"
    if not path.is_file():
        print(f"MISSING {path}", file=sys.stderr)
        return 1
    data = json.loads(path.read_text())
    scripts = data.setdefault("scripts", {})
    before = scripts.get("build")
    scripts["build"] = BUILD
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    print(f"package.json build: {before!r} -> {BUILD!r}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
