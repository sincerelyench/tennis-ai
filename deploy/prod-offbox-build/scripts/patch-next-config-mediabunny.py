#!/usr/bin/env python3
"""Remove mediabunny from transpilePackages in next.config.* (ZQ-183)."""
from __future__ import annotations

import re
import sys
from pathlib import Path

CANDIDATES = (
    "next.config.ts",
    "next.config.mjs",
    "next.config.js",
    "next.config.cjs",
)


def strip_mediabunny(text: str) -> tuple[str, bool]:
    original = text
    # Drop a whole transpilePackages line that only lists mediabunny.
    text = re.sub(
        r"^[ \t]*transpilePackages\s*:\s*\[\s*[\"']mediabunny[\"']\s*\]\s*,?[ \t]*\n",
        "",
        text,
        flags=re.M,
    )
    # Or remove mediabunny from a multi-entry list.
    text = re.sub(r"[\"']mediabunny[\"']\s*,\s*", "", text)
    text = re.sub(r",\s*[\"']mediabunny[\"']", "", text)
    # Empty transpilePackages leftover → drop the key.
    text = re.sub(
        r"^[ \t]*transpilePackages\s*:\s*\[\s*\]\s*,?[ \t]*\n",
        "",
        text,
        flags=re.M,
    )
    return text, text != original


def main() -> int:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else "/opt/tennis-ai")
    prefer_kit = root / "next.config.ts"
    # If caller passes a kit next.config.ts to install first:
    if len(sys.argv) > 2:
        src = Path(sys.argv[2])
        if src.is_file():
            prefer_kit.write_text(src.read_text())
            print(f"installed {src} -> {prefer_kit}")

    changed_any = False
    for name in CANDIDATES:
        path = root / name
        if not path.is_file():
            continue
        text, changed = strip_mediabunny(path.read_text())
        if changed:
            path.write_text(text)
            print(f"patched {path}: removed mediabunny transpilePackages")
            changed_any = True
        else:
            print(f"ok {path}: no mediabunny transpilePackages entry")
        break
    else:
        print(f"MISSING next.config.* under {root}", file=sys.stderr)
        return 1

    # Sanity: mediabunny must not remain in transpilePackages.
    for name in CANDIDATES:
        path = root / name
        if not path.is_file():
            continue
        body = path.read_text()
        if re.search(r"transpilePackages[\s\S]{0,200}mediabunny", body):
            print(f"FAIL {path} still references mediabunny in transpilePackages", file=sys.stderr)
            return 2
        break

    if not changed_any:
        print("no-op (already clean or kit installed without prior mediabunny line)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
