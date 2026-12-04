#!/usr/bin/env python3
"""Style ratchet: raw colours and sizes may only go down.

Counts, in every file under css/ and js/ (except css/tokens.css, where these values belong):
  hex      raw hex colours (#abc, #aabbcc, #aabbccdd)
  font-px  pixel font sizes: CSS font-size / font shorthand, style fontSize, canvas `12px Font` strings
  radius   pixel border radii in CSS

and compares each file with tests/style-baseline.json. A file may not gain any; a new file must have none.
When you remove some, run with --update to lower the baseline.

Usage:  python3 tests/style_lint.py [--update]
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASELINE = os.path.join(ROOT, "tests", "style-baseline.json")
EXEMPT = {"css/tokens.css"}

HEX = re.compile(r"(?<![\w&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![\w-])")
FONT_PX = re.compile(
    r"font-size\s*:\s*\d+(?:\.\d+)?px"                 # CSS font-size: 12px
    r"|font\s*:[^;{}]*?\b\d+(?:\.\d+)?px"              # CSS font: 500 12px/1 …
    r"|fontSize\s*:\s*['\"`]?\d+(?:\.\d+)?px"          # style { fontSize: '12px' }
    r"|['\"`](?:(?:bold|italic|\d00|600|500)\s+)*\d+(?:\.\d+)?px\s"  # canvas '12px Space Grotesk'
)
RADIUS = re.compile(r"border-radius\s*:\s*\d+(?:\.\d+)?px")


def strip_comments(text, ext):
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    if ext == ".js":
        text = re.sub(r"(?m)(?<![:'\"`\\])//[^\n]*", "", text)
    return text


def count(path):
    ext = os.path.splitext(path)[1]
    with open(path, encoding="utf-8") as f:
        text = strip_comments(f.read(), ext)
    out = {"hex": len(HEX.findall(text)), "font-px": len(FONT_PX.findall(text))}
    if ext == ".css":
        out["radius"] = len(RADIUS.findall(text))
    return {k: v for k, v in out.items() if v}


def scan():
    result = {}
    for top in ("css", "js"):
        for d, _, files in os.walk(os.path.join(ROOT, top)):
            for name in sorted(files):
                if not name.endswith((".css", ".js")):
                    continue
                rel = os.path.relpath(os.path.join(d, name), ROOT).replace(os.sep, "/")
                if rel in EXEMPT:
                    continue
                c = count(os.path.join(d, name))
                if c:
                    result[rel] = c
    return dict(sorted(result.items()))


def totals(data):
    t = {}
    for c in data.values():
        for k, v in c.items():
            t[k] = t.get(k, 0) + v
    return t


def main():
    now = scan()
    if "--update" in sys.argv or not os.path.exists(BASELINE):
        with open(BASELINE, "w", encoding="utf-8") as f:
            json.dump(now, f, indent=1)
            f.write("\n")
        print("Baseline written:", totals(now))
        return 0
    with open(BASELINE, encoding="utf-8") as f:
        base = json.load(f)
    worse, better = [], []
    for rel, c in now.items():
        for k, v in c.items():
            b = base.get(rel, {}).get(k, 0)
            if v > b:
                worse.append(f"  {rel}: {k} {b} → {v}")
            elif v < b:
                better.append(f"  {rel}: {k} {b} → {v}")
    for rel, c in base.items():
        for k, b in c.items():
            if now.get(rel, {}).get(k, 0) < b and rel not in now:
                better.append(f"  {rel}: {k} {b} → 0")
    print("Now:", totals(now), " baseline:", totals(base))
    if better:
        print("Fewer raw values (run with --update to lock this in):\n" + "\n".join(better))
    if worse:
        print("New raw values: use the tokens in css/tokens.css instead:\n" + "\n".join(worse))
        return 1
    print("OK: no new raw colours, font sizes or radii.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
