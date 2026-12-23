"""Check every script note before anything is built.

python check_scripts.py [scripts_dir]
Exits 1 if any script fails a hard check (shot list out of sync with the script, banned name, bad mood line).
"""
import os, re, sys, pathlib

WPM = 221   # measured on finished shorts with the default voice; mood pauses make a script run longer than this
HOLD = 0.9  # closing hold added by render.mjs
MAX_SECONDS = 45
MOODS = {"plain", "soft", "hush", "scared", "shout", "sad", "dread", "proud"}  # keep in step with voice.py
BANNED = set()  # lowercase names you never want to reuse, e.g. heroes of channels you admire
HERE = pathlib.Path(__file__).parent
DIR = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else os.environ.get("SCRIPTS_DIR", HERE / "scripts"))

def words(s):
    return re.findall(r"[A-Za-z0-9']+", s.replace("\u2019", "'"))

def block(md, kind):
    m = re.search(rf"```{kind}\n(.*?)\n```", md, re.S)
    return m.group(1) if m else ""

def check(path):
    md = path.read_text(encoding="utf-8")
    if re.search(r"^kind: scene$", md, re.M):
        print(f"{path.stem[:42]:42} one sample scene, not a full script"); return True
    script, desc = block(md, "text"), block(md, "desc")
    vo = [row.split("|")[2].strip() for row in md.splitlines() if re.match(r"\|\s*\d+\s*\|", row)]
    if not script or not vo:
        print(f"{path.stem[:42]:42} ERROR: needs a ```text block and a shot-list table"); return False
    w = words(script)
    secs = len(w) / WPM * 60 + HOLD
    errors, warn = [], []
    if [x.lower() for x in words(" ".join(vo))] != [x.lower() for x in w]:
        errors.append("shot list VO != script")
    if hit := BANNED & {x.lower() for x in w}:
        errors.append(f"banned name {hit}")
    sents = [s.strip() for s in re.findall(r'.+?[.!?]["”]?(?=\s|$)', script)]
    for line in block(md, "mood").splitlines():
        mood, _, start = (p.strip() for p in line.partition("|"))
        if mood not in MOODS or not start or not any(s.startswith(start) for s in sents):
            errors.append(f"bad mood line '{line}'")
    if secs > MAX_SECONDS: warn.append(f"over {MAX_SECONDS}s: cut whole shot rows")
    if secs / len(vo) > 2.2: warn.append("shots too long (>2.2s avg)")
    title = re.search(r"\*\*Title:\*\*\s*(.+)", md)
    if not title: warn.append("no title")
    elif len(title.group(1)) > 100: warn.append(f"title is {len(title.group(1))} characters (max 100)")
    tags = re.findall(r"#\w+", desc.strip().splitlines()[-1]) if desc.strip() else []
    if len(tags) != 10: warn.append(f"{len(tags)} hashtags on the last description line (want 10)")
    if any(t != t.lower() for t in tags): warn.append("hashtags should be lowercase")
    print(f"{path.stem[:42]:42} {len(w):4}w {secs:5.1f}s {len(vo):3} shots {secs/len(vo):4.2f}s/shot"
          + "".join(f"  ERROR: {e}" for e in errors) + "".join(f"  warn: {x}" for x in warn))
    return not errors

if __name__ == "__main__":
    ok = [check(p) for p in sorted(DIR.glob("*.md"))]
    sys.exit(0 if ok and all(ok) else 1)
