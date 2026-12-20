#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Thin CLI wrapper around yomikata_tokens.core.

Usage:
    python build_yomikata.py article.txt -o out.json [--check] [--stats]
    python build_yomikata.py - < article.txt > out.json
    python build_yomikata.py --no-sudachi article.txt
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

# The package lives inside the skill directory so the skill folder is
# self-contained and portable: <skill>/yomikata_tokens.
_SKILL_ROOT = Path(__file__).resolve().parents[1]
if str(_SKILL_ROOT) not in sys.path:
    sys.path.insert(0, str(_SKILL_ROOT))

from yomikata_tokens import Builder, Sudachi, SudachiUnavailable, no_sudachi, self_check  # noqa: E402


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Tokenize Japanese text into a Yomikata v1 JSON skeleton with SudachiPy")
    ap.add_argument("source", nargs="?", help="UTF-8 input file; '-' or omitted for stdin")
    ap.add_argument("--out", "-o", help="output file (default stdout)")
    ap.add_argument("--language", default="zh-CN", help="translationLanguage field")
    ap.add_argument("--stats", action="store_true", help="print counts to stderr")
    ap.add_argument("--check", action="store_true", help="validate structure and exit 1 on violations")
    ap.add_argument("--no-sudachi", action="store_true", help="split only, no SudachiPy")
    args = ap.parse_args(argv)

    if args.source and args.source != "-":
        raw = Path(args.source).read_text(encoding="utf-8")
    else:
        raw = sys.stdin.buffer.read().decode("utf-8")
    if not raw.strip():
        print("build_yomikata: empty input", file=sys.stderr)
        return 2

    if args.no_sudachi:
        doc = no_sudachi(raw, args.language)
    else:
        try:
            sd = Sudachi()
        except SudachiUnavailable as exc:
            print(f"build_yomikata: SudachiPy unavailable ({exc})", file=sys.stderr)
            return 3
        builder = Builder(sd, args.language)
        try:
            doc = builder.document(raw)
        except ValueError as exc:
            print(f"build_yomikata: {exc}", file=sys.stderr)
            return 2
        if args.stats:
            print("build_yomikata:", json.dumps(builder.stats, ensure_ascii=False), file=sys.stderr)

    if args.check:
        errors = self_check(doc)
        if errors:
            for e in errors:
                print(f"build_yomikata check: {e}", file=sys.stderr)
            return 1

    out = json.dumps(doc, ensure_ascii=False, indent=2) + "\n"
    if args.out:
        Path(args.out).write_text(out, encoding="utf-8")
    else:
        sys.stdout.write(out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
