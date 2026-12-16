"""Reads `npm audit --json` on stdin; prints every high/critical advisory not in the accepted list.

Usage: npm audit --omit=dev --json | python3 audit-gate.py GHSA-xxxx,GHSA-yyyy
Only the package that carries the advisory is judged: packages that merely depend on it
(`via` holds names, not advisories) are skipped so one accepted advisory is accepted once.
"""
import json
import sys

accepted = set(sys.argv[1].split(",")) if len(sys.argv) > 1 and sys.argv[1] else set()
data = json.load(sys.stdin)  # an unparsable report must fail the check, never pass it

for name, vuln in data.get("vulnerabilities", {}).items():
    if vuln["severity"] not in ("high", "critical"):
        continue
    advisories = {v["url"].rsplit("/", 1)[-1] for v in vuln["via"] if isinstance(v, dict)}
    if not advisories or advisories <= accepted:
        continue
    print(f"{name} ({vuln['severity']}) {sorted(advisories - accepted)}")
