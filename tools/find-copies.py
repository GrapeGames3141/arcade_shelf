"""Find copies of Arcade Shelf games on GitHub.

Every published page carries the watermark token below (in a comment and in a JS string) plus a per-page id,
and links to thearcadeshelf.com/terms. This searches GitHub code for those markers and for a few distinctive
game strings, and lists every hit outside our own account.

Needs the GitHub CLI signed in (`gh auth login`). GitHub code search only covers default branches and is rate
limited (about 10 searches a minute), so the script pauses between searches.

    python tools/find-copies.py
"""
import json, subprocess, sys, time

OWNER = "grapegames3141"
QUERIES = [
    "ArcadeShelfWM7f3k9q2x",            # build watermark (tools/build-pages.py WM_TOKEN)
    '"thearcadeshelf.com/terms"',
    '"The Arcade Shelf. All rights reserved"',
    '"thearcadeshelf"',
    '"arcade-offline-pack"',             # the offline shelf message
]

def search(q):
    out = subprocess.run(["gh", "api", "-X", "GET", "search/code", "-f", f"q={q}", "-f", "per_page=100"],
                         capture_output=True, text=True)
    if out.returncode: print(f"  search failed: {out.stderr.strip()}", file=sys.stderr); return []
    return json.loads(out.stdout).get("items", [])

hits = {}
for i, q in enumerate(QUERIES):
    if i: time.sleep(7)
    print(f"searching {q} ...")
    for item in search(q):
        repo = item["repository"]["full_name"]
        if repo.split("/")[0].lower() == OWNER: continue
        hits.setdefault(repo, set()).add(item["path"])

if not hits: print("\nNo copies found on GitHub.")
for repo, paths in sorted(hits.items()):
    print(f"\nhttps://github.com/{repo}")
    for p in sorted(paths)[:20]: print(f"  {p}")
    if len(paths) > 20: print(f"  ... and {len(paths) - 20} more")
if hits: print("\nTo get a copy taken down: https://github.com/contact/dmca")
