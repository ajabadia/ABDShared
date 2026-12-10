#!/usr/bin/env python3
"""
Clean-clone HEAD export verification gate for ABDSynths release builds.
"""

from __future__ import annotations

import argparse
import io
import json
import os
import shutil
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path


def run_git(repo: Path, args: list[str]) -> subprocess.CompletedProcess[bytes]:
    return subprocess.run(
        ["git", "-C", str(repo), *args],
        capture_output=True,
        check=False,
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Export clean git archive of ref and optionally run a command.")
    parser.add_argument("--repo", default=".", help="Path to git repository root.")
    parser.add_argument("--ref", default="HEAD", help="Git ref to export (default: HEAD).")
    parser.add_argument("--check-dirty", action="store_true", help="Fail if working tree has uncommitted changes.")
    parser.add_argument("--command", default="", help="Optional shell command to run inside the clean export directory.")
    parser.add_argument("--json", action="store_true", help="Print JSON summary.")
    args = parser.parse_args()

    repo = Path(args.repo).resolve()
    rev = run_git(repo, ["rev-parse", args.ref])
    if rev.returncode != 0:
        err = rev.stderr.decode("utf-8", errors="replace").strip()
        if args.json:
            print(json.dumps({"ok": False, "error": err or f"Invalid ref {args.ref}"}))
        else:
            print(f"[clean-clone] ERROR: {err}", file=sys.stderr)
        return 1

    commit_sha = rev.stdout.decode("utf-8", errors="replace").strip()
    dirty_proc = run_git(repo, ["status", "--porcelain"])
    dirty_lines = [ln for ln in dirty_proc.stdout.decode("utf-8", errors="replace").splitlines() if ln.strip()]
    if args.check_dirty and dirty_lines:
        msg = f"Working tree is dirty ({len(dirty_lines)} uncommitted path(s))"
        if args.json:
            print(json.dumps({"ok": False, "commit": commit_sha, "dirty": True, "dirtyCount": len(dirty_lines), "error": msg}))
        else:
            print(f"[clean-clone] FAIL: {msg}", file=sys.stderr)
        return 2

    archive_proc = run_git(repo, ["archive", "--format=tar", args.ref])
    if archive_proc.returncode != 0:
        err = archive_proc.stderr.decode("utf-8", errors="replace").strip()
        if args.json:
            print(json.dumps({"ok": False, "commit": commit_sha, "error": err or "git archive failed"}))
        else:
            print(f"[clean-clone] ERROR: git archive failed: {err}", file=sys.stderr)
        return 1

    tmp_dir = Path(tempfile.mkdtemp(prefix="abd_clean_clone_"))
    try:
        with tarfile.open(fileobj=io.BytesIO(archive_proc.stdout), mode="r:") as tf:
            members = tf.getmembers()
            tf.extractall(path=tmp_dir, filter="data")

        cmd_exit = 0
        if args.command.strip():
            run_res = subprocess.run(args.command, cwd=tmp_dir, shell=True, check=False)
            cmd_exit = run_res.returncode

        result = {
            "ok": cmd_exit == 0,
            "repo": str(repo),
            "ref": args.ref,
            "commit": commit_sha,
            "dirtyCount": len(dirty_lines),
            "exportedEntries": len(members),
            "commandExit": cmd_exit,
        }
        if args.json:
            print(json.dumps(result))
        else:
            print(f"[clean-clone] PASS ref={args.ref} ({commit_sha[:12]}) entries={len(members)}")
        return 0 if cmd_exit == 0 else cmd_exit
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    raise SystemExit(main())
