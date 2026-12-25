#!/usr/bin/env python3
"""
audit_line_limits.py — Suite-wide source line-limit gate (< 300 lines C++, < 200 lines Web).
"""

from __future__ import annotations

import argparse
import os
import re
import sys
from pathlib import Path

CPP_EXTS = {".h", ".hpp", ".cpp"}
WEB_EXTS = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".css", ".html"}
SKIP_DIRS = {".git", ".codebase-memory", ".freebuff", "node_modules", "__pycache__", "dist", "SDKs", "Vendor", "vendor"}
BANNER_WINDOW = 10

CPP_BANNER = re.compile(
    r"//\s*L[IÍ]MITE\s*<\s*\d+\s+superado\s*\(\d{4}-\d{2}-\d{2}\)\.\s*(?P<waiver>EXCEPCI[OÓ]N|DEUDA)"
)
WEB_BANNER = re.compile(r"Line limit:\s*<\s*\d+\s*\((?P<waiver>exception|debt)\b", re.IGNORECASE)


def kind_of(path: Path) -> str | None:
    suf = path.suffix.lower()
    if suf in CPP_EXTS:
        return "cpp"
    if suf in WEB_EXTS:
        return "web"
    return None


def load_allowlist(path: Path) -> dict[str, int]:
    entries: dict[str, int] = {}
    if not path.is_file():
        return entries
    for raw in path.read_text(encoding="utf-8", errors="replace").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        parts = line.split("\t")
        if len(parts) == 2 and parts[1].isdigit():
            entries[parts[0].replace("\\", "/")] = int(parts[1])
    return entries


def check_banner(lines: list[str], kind: str) -> str | None:
    head = "\n".join(lines[:BANNER_WINDOW])
    pat = CPP_BANNER if kind == "cpp" else WEB_BANNER
    m = pat.search(head)
    if not m:
        return None
    w = m.group("waiver").lower()
    return "deuda" if w in ("deuda", "debt") else "excepcion"


def audit_repo(root: Path, cpp_limit: int = 300, web_limit: int = 200, allowlist_path: Path | None = None, strict: bool = False):
    allow = load_allowlist(allowlist_path) if allowlist_path else {}
    violations: list[tuple[str, int, int, str]] = []
    scanned = 0

    for dirpath, dirnames, filenames in os.walk(root):
        rel_dir = Path(dirpath).relative_to(root).as_posix()
        dirnames[:] = [
            d for d in sorted(dirnames)
            if d not in SKIP_DIRS and not (rel_dir == "." and d.lower().startswith("build"))
        ]
        for fname in sorted(filenames):
            if fname.endswith(".gen.ts") or fname.endswith(".gen.js") or fname.endswith(".gen.h"):
                continue
            fp = Path(dirpath) / fname
            kind = kind_of(fp)
            if not kind:
                continue
            scanned += 1
            lines = fp.read_text(encoding="utf-8", errors="replace").splitlines()
            n = len(lines)
            limit = cpp_limit if kind == "cpp" else web_limit
            if n < limit:
                continue
            rel = fp.relative_to(root).as_posix()
            waiver = check_banner(lines, kind)
            if waiver == "excepcion":
                continue
            if waiver == "deuda" and not strict:
                continue
            if not strict and allow.get(rel) == n:
                continue
            violations.append((rel, n, limit, waiver or "no-waiver"))

    return scanned, violations


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Audit C++ and Web file line limits.")
    parser.add_argument("--root", type=Path, default=Path.cwd())
    parser.add_argument("--cpp-limit", type=int, default=300)
    parser.add_argument("--web-limit", type=int, default=200)
    parser.add_argument("--allowlist", type=Path, default=None)
    parser.add_argument("--strict", action="store_true")
    parser.add_argument("--list", action="store_true")
    args = parser.parse_args(argv)

    root = args.root.resolve()
    allow_path = args.allowlist or (root / "Scripts" / "line_limits_allowlist.txt")
    scanned, violations = audit_repo(root, args.cpp_limit, args.web_limit, allow_path, args.strict)
    if args.list or violations:
        for rel, n, limit, status in violations:
            print(f"{rel}: {n} lines (limit < {limit}) [{status}]", file=sys.stderr if violations else sys.stdout)
    print(f"audit_line_limits: scanned={scanned} violations={len(violations)}")
    return 0 if not violations else 1


if __name__ == "__main__":
    raise SystemExit(main())
