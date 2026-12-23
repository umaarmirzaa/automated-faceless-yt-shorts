"""Voiceover for any short: Kokoro (local) per sentence, silence trimmed, tight gaps, then word timings via faster-whisper.

python -P voice.py <NN> [voice] [target_wpm]   -> out/sNN/voice.wav, out/sNN/words.json
"""
import json, os, re, sys, difflib, pathlib
import numpy as np, soundfile as sf, kokoro_onnx

HERE = pathlib.Path(__file__).parent
ID = sys.argv[1].zfill(2)
OUT = HERE / "out" / f"s{ID}"; OUT.mkdir(parents=True, exist_ok=True)
MODELS = pathlib.Path(os.environ.get("KOKORO_DIR", pathlib.Path.home() / ".cache/kokoro"))  # holds kokoro-v1.0.onnx and voices-v1.0.bin (any depth)
VOICE = sys.argv[2] if len(sys.argv) > 2 else "adam"
# A profile is a voice at a fixed speed with a pitch lift. "adam" = Kokoro am_adam, 1.18x, +1.5 semitones: a fast, bright young narrator.
# Any other name is used as a plain Kokoro voice (af_heart, am_michael, ...) and its speed is solved to hit target_wpm.
PROFILES = {"adam": dict(voice="am_adam", speed=1.18, pitch=1.5)}
PROF = PROFILES.get(VOICE)
if PROF: VOICE = PROF["voice"]
TARGET_WPM = float(sys.argv[3]) if len(sys.argv) > 3 else 223
GAP = 0.07  # seconds between sentences; the niche cuts every pause

SCRIPTS = pathlib.Path(os.environ.get("SCRIPTS_DIR", HERE / "scripts"))
md = next(SCRIPTS.glob(f"{ID} *.md")).read_text(encoding="utf-8")
SCRIPT = re.search(r"```text\n(.*?)\n```", md, re.S).group(1)
WORDS = re.findall(r"[A-Za-z0-9']+", SCRIPT)
# sentence split that keeps quotes attached
SENTS = [s.strip() for s in re.findall(r'.+?[.!?]["”]?(?=\s|$)', SCRIPT)]

# Expression: an optional ```mood block in the script note, one "mood | first words of a sentence" per line.
# Kokoro has no emotion control, so a mood only changes speed, pitch, loudness and the pause after. No block = a plain read.
MOODS = {"plain": (1, 0, .75, GAP), "soft": (.9, -.5, .55, .25), "hush": (.82, -1.2, .4, .4), "scared": (1.08, 1.3, .75, .12),
         "shout": (1.06, 2, 1, .2), "sad": (.85, -1, .6, .35), "dread": (.8, -2, .7, .5), "proud": (.94, .6, .95, .25)}
_mb = re.search(r"```mood\n(.*?)\n```", md, re.S)
CUES = [(m.strip(), s.strip()) for m, s in (l.split("|", 1) for l in _mb.group(1).splitlines())] if _mb else []
for m, s in CUES: assert m in MOODS and any(x.startswith(s) for x in SENTS), f"bad mood line: {m} | {s}"

def shift(y, sr, semis):  # change pitch, keep length: resample, then undo the tempo change with atempo
    import subprocess, tempfile
    f = 2 ** (semis / 12); tmp = pathlib.Path(tempfile.mkdtemp()); sf.write(tmp / "in.wav", y, sr)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(tmp / "in.wav"), "-af", f"asetrate={int(sr * f)},aresample={sr},atempo={1 / f:.5f}", str(tmp / "out.wav")], check=True)
    return sf.read(tmp / "out.wav", dtype="float32")[0]

def model_file(name):
    f = next(MODELS.rglob(name), None)
    if not f: sys.exit(f"{name} not found under {MODELS}: download it (see README) or set KOKORO_DIR")
    return str(f)
model = kokoro_onnx.Kokoro(model_file("kokoro-v1.0.onnx"), model_file("voices-v1.0.bin"))

def trim(x, sr, thr=0.012):
    on = np.where(np.abs(x) > thr)[0]
    if not len(on): return x
    return x[max(0, on[0] - int(0.02 * sr)): on[-1] + int(0.04 * sr)]

def render(speed):
    parts, sr = [], 24000
    for sent in SENTS:
        sp, semis, gain, pause = MOODS[next((m for m, s in CUES if sent.startswith(s)), "plain")]
        y, sr = model.create(sent, voice=VOICE, speed=speed * sp, lang="en-us")
        y = trim(np.asarray(y, dtype=np.float32), sr)
        if CUES:
            y = shift(y, sr, semis + ((PROF or {}).get("pitch") or 0))
            y = (y * gain / np.abs(y).max()).astype(np.float32)
        parts += [y, np.zeros(int(pause * sr), np.float32)]
    return np.concatenate(parts), sr

# one probe pass to measure the voice's natural rate, then one corrected pass
speed = PROF["speed"] if PROF else 1.0
for _ in range(1 if PROF else 3):  # rate isn't linear in speed (fixed gaps), so converge in a few passes
    y, sr = render(speed)
    wpm = len(WORDS) / (len(y) / sr) * 60
    if PROF or abs(wpm - TARGET_WPM) < 3: break
    speed = round(speed * TARGET_WPM / wpm, 3)
if PROF and PROF.get("pitch") and not CUES:  # with mood cues the pitch is already applied per sentence
    y = shift(y, sr, PROF["pitch"])
y = 0.89 * y / np.abs(y).max()
sf.write(OUT / "voice.wav", y, sr)
dur = len(y) / sr

# word timings: whisper, then map onto our script tokens so captions use our spelling
from faster_whisper import WhisperModel
segs, _ = WhisperModel("small", device="cpu", compute_type="int8").transcribe(str(OUT / "voice.wav"), word_timestamps=True, language="en")
hw = [(re.sub(r"[^a-z0-9']", "", w.word.lower()), w.start, w.end) for s in segs for w in s.words]
ours = [w.lower() for w in WORDS]
times = [None] * len(ours)
for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, ours, [h[0] for h in hw], autojunk=False).get_opcodes():
    if tag in ("equal", "replace"):
        for k in range(i2 - i1):
            j = min(j1 + k, j2 - 1)
            if j >= j1: times[i1 + k] = [hw[j][1], hw[j][2]]
# fill any gaps by interpolation
for i, t in enumerate(times):
    if t is None:
        prev = next((times[k][1] for k in range(i - 1, -1, -1) if times[k]), 0.0)
        nxt = next((times[k][0] for k in range(i + 1, len(times)) if times[k]), dur)
        times[i] = [prev, prev + (nxt - prev) / 2]
matched = sum(1 for tag, i1, i2, *_ in difflib.SequenceMatcher(None, ours, [h[0] for h in hw], autojunk=False).get_opcodes() if tag == "equal" for _ in range(i2 - i1))
json.dump({"voice": VOICE, "speed": speed, "duration": dur, "words": [{"w": w, "s": round(t[0], 3), "e": round(t[1], 3)} for w, t in zip(WORDS, times)]},
          open(OUT / "words.json", "w"), indent=0)
gaps = [b["s"] - a["e"] for a, b in zip(*(json.load(open(OUT / "words.json"))["words"][i:] for i in (0, 1)))]
print(f"voice={VOICE} speed={speed} dur={dur:.1f}s words={len(WORDS)} wpm={len(WORDS)/dur*60:.0f} whisper-match={matched}/{len(WORDS)} max-gap={max(gaps):.2f}s")
assert matched / len(WORDS) > 0.9, "whisper disagrees with the script: check the audio"
