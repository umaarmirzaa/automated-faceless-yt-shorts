"""Music bed + final mix for any short.

One track under the whole video, a low boom on the rule, optional one-beat dropout, optional one-shot SFX, music 12 dB under the voice.
python -P music.py <NN>  -> out/sNN/music.wav, out/sNN/mix.wav   (run voice.py and `render.mjs NN prep` first)

Settings come from an optional ```music block (JSON) in the script note; shot numbers are 1-based rows of the shot list:
  {"boom_shot": 1, "drop_shot": 13, "cut": [23, 0.6], "sfx": [["thud", 10, 0.5]], "bed": "synth", "bed_start": 0,
   "bpm": 90, "chords": "minor", "switch_shot": 28, "chords2": "lift"}
  bed: "synth" = made here in code (yours to use), "none", or the path of an audio file YOU HAVE THE RIGHTS TO (wav/flac/ogg/mp3).
"""
import json, os, pathlib, re, sys
import numpy as np, soundfile as sf

CHORDS = {
    "minor": [[57, 60, 64], [53, 57, 60], [48, 55, 60, 64], [55, 59, 62]],      # Am F C G: the default, bright minor loop
    "dark": [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]],           # Dm Bb F C: night, lower
    "lift": [[53, 57, 60, 65], [48, 52, 55, 60], [55, 59, 62, 67], [57, 60, 64, 69]],  # F C G Am: the payoff
}
HERE = pathlib.Path(__file__).parent
ID = sys.argv[1].zfill(2)
note_md = next(pathlib.Path(os.environ.get("SCRIPTS_DIR", HERE / "scripts")).glob(f"{ID} *.md")).read_text(encoding="utf-8")
_m = re.search(r"```music\n(.*?)\n```", note_md, re.S)
CFG = {"bpm": 90, "chords": "minor", "boom_shot": 1, "drop_shot": None, "sfx": [], "bed": "synth", **(json.loads(_m.group(1)) if _m else {})}
OUT = pathlib.Path(__file__).parent / "out" / f"s{ID}"
SR = 48000
tl = json.load(open(OUT / "timeline.json"))
shot_t = lambda k: tl["shots"][k - 1]["start"]
voice, vsr = sf.read(OUT / "voice.wav", dtype="float32")
voice = np.interp(np.arange(int(len(voice) * SR / vsr)) / SR, np.arange(len(voice)) / vsr, voice).astype(np.float32)
N = int(tl["duration"] * SR) + SR
BPM = CFG["bpm"]; beat = 60 / BPM; bar = 4 * beat
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def env(n, a, r):  # attack / release envelope over n samples
    e = np.ones(n, np.float32); na, nr = min(n, int(a * SR)), min(n, int(r * SR))
    e[:na] = np.linspace(0, 1, na); e[-nr:] = np.minimum(e[-nr:], np.linspace(1, 0, nr)); return e

def saw(f, n, detune=0.0):
    ph = (np.arange(n) / SR * f * (1 + detune)) % 1.0
    return 2 * ph - 1

def lowpass(x, cutoff):  # one-pole filter
    a = np.exp(-2 * np.pi * cutoff / SR); y = np.empty_like(x); acc = 0.0
    for i in range(0, len(x), 4096):
        blk = x[i:i + 4096]; out = np.empty_like(blk)
        for j, v in enumerate(blk): acc = (1 - a) * v + a * acc; out[j] = acc
        y[i:i + 4096] = out
    return y

switch = shot_t(CFG["switch_shot"]) if CFG.get("switch_shot") else None
nbars = int(N / SR / bar) + 1
pad = np.zeros(N, np.float32); pluck = np.zeros(N, np.float32); pulse = np.zeros(N, np.float32)
for b in range(nbars):
    s0 = int(b * bar * SR); n = int(bar * SR); s1 = min(N, s0 + n); n = s1 - s0
    if n <= 0: break
    prog = CHORDS[CFG["chords2"] if switch is not None and b * bar >= switch - 0.01 else CFG["chords"]]
    ch = prog[b % 4]
    tone = sum(saw(hz(m), n) + saw(hz(m), n, 0.004) for m in ch) / (2 * len(ch))
    pad[s0:s1] += tone * env(n, 0.25, 0.4)
    pad[s0:s1] += 0.5 * np.sin(2 * np.pi * hz(ch[0] - 12) * np.arange(n) / SR) * env(n, 0.05, 0.3)  # bass
    arp = ch + [ch[1] + 12]
    for k in range(8):  # eighth-note pluck
        p0 = s0 + int(k * beat / 2 * SR); pn = int(0.45 * SR)
        if p0 + pn > N: break
        tt = np.arange(pn) / SR
        pluck[p0:p0 + pn] += np.sin(2 * np.pi * hz(arp[k % 4] + 12) * tt) * np.exp(-tt * 9)
    for k in range(4):  # soft pulse on each beat
        p0 = s0 + int(k * beat * SR); pn = int(0.18 * SR)
        if p0 + pn > N: break
        tt = np.arange(pn) / SR
        pulse[p0:p0 + pn] += np.sin(2 * np.pi * (70 - 30 * tt / 0.18) * tt) * np.exp(-tt * 22)
music = lowpass(pad, 1400) * 0.9 + pluck * 0.35 + pulse * 0.5

note = ""
if CFG["bed"] not in ("synth", "none"):  # your own track, looped with 1.5 s crossfades when it is shorter than the video
    bed, bsr = sf.read(HERE / CFG["bed"], dtype="float32")
    if bed.ndim > 1: bed = bed.mean(axis=1)
    if bsr != SR: bed = np.interp(np.arange(int(len(bed) * SR / bsr)) / SR, np.arange(len(bed)) / bsr, bed).astype(np.float32)
    bed = bed[int(CFG.get("bed_start", 0) * SR):]
    xf = int(1.5 * SR); ramp = np.linspace(0, 1, xf, dtype=np.float32); loop = bed.copy()
    while len(loop) < N:
        loop = np.concatenate([loop[:-xf], loop[-xf:] * (1 - ramp) + bed[:xf] * ramp, bed[xf:]])
    music = loop[:N].copy(); note += f" | bed: {CFG['bed']}"
if CFG.get("drop_shot"):  # one beat of silence on a big moment, with short fades so it doesn't click
    drop0 = shot_t(CFG["drop_shot"]) + 0.25; g = np.ones(N, np.float32)
    a, b_, c = int(drop0 * SR), int((drop0 + beat) * SR), int(0.03 * SR)
    g[a:b_] = 0; g[a - c:a] = np.linspace(1, 0, c); g[b_:b_ + c] = np.linspace(0, 1, c)
    music *= g; note += f" | dropout at {drop0:.2f}s"
if CFG.get("cut"):  # the music stops dead at a moment (the cliffhanger), silence from then on
    ck, coff = CFG["cut"]; c0 = int((shot_t(ck) + coff) * SR); cf = int(0.015 * SR); g = np.ones(N, np.float32); g[c0:] = 0; g[c0 - cf:c0] = np.linspace(1, 0, cf)
    music *= g; note += f" | music cut at {c0 / SR:.2f}s"
music[:int(0.15 * SR)] *= np.linspace(0, 1, int(0.15 * SR)); music[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

# the boom on the rule: pitched-down sine + noise thump, ~2.5 s tail
bn = int(2.6 * SR); bt = np.arange(bn) / SR
boom = np.sin(2 * np.pi * np.cumsum(48 * np.exp(-bt * 1.2) + 30) / SR) * np.exp(-bt * 1.6)
boom += 0.3 * np.random.default_rng(1).standard_normal(bn) * np.exp(-bt * 18)

def bell():  # church-bell strike: inharmonic partials, long decay
    n = int(4.5 * SR); tt = np.arange(n) / SR; f0 = 196.0
    parts = [(0.5, 1.0, 0.6), (1.0, 1.0, 0.9), (1.19, 0.6, 1.3), (1.5, 0.5, 1.6), (2.0, 0.45, 2.0), (2.5, 0.3, 2.6), (3.0, 0.25, 3.2), (4.2, 0.15, 4.0)]
    y = sum(amp * np.sin(2 * np.pi * f0 * r * tt) * np.exp(-tt * dec) for r, amp, dec in parts)
    y[: int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR))
    return (y / np.abs(y).max()).astype(np.float32)

def poof():  # teleport whoosh: a short burst of noise that sweeps down in pitch, then a soft puff
    n = int(0.7 * SR); tt = np.arange(n) / SR; r = np.random.default_rng(5)
    sweep = np.sin(2 * np.pi * np.cumsum(900 * np.exp(-tt * 7) + 120) / SR) * np.exp(-tt * 6)
    puff = lowpass(r.standard_normal(n).astype(np.float32), 2500) * np.exp(-tt * 7) * 2.2
    y = sweep * 0.6 + puff; y[: int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR))
    return (y / np.abs(y).max()).astype(np.float32)

def thud():  # a giant foot hitting the ground: low sine drop + a burst of rumble
    n = int(1.4 * SR); tt = np.arange(n) / SR; r = np.random.default_rng(9)
    y = np.sin(2 * np.pi * np.cumsum(70 * np.exp(-tt * 9) + 28) / SR) * np.exp(-tt * 3.2) + 0.5 * lowpass(r.standard_normal(n).astype(np.float32), 400) * np.exp(-tt * 7) * 3
    y[: int(0.003 * SR)] *= np.linspace(0, 1, int(0.003 * SR)); return (y / np.abs(y).max()).astype(np.float32)

def chime():  # a soft two-note sparkle
    n = int(1.6 * SR); tt = np.arange(n) / SR; y = np.zeros(n, np.float32)
    for k, (f, at) in enumerate([(880, 0.0), (1318.5, 0.11), (1760, 0.22)]):
        m = tt >= at; y[m] += np.sin(2 * np.pi * f * (tt[m] - at)) * np.exp(-(tt[m] - at) * 3.5) * 0.6
    y[: int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR)); return (y / np.abs(y).max()).astype(np.float32)

# levels: music RMS sits 12 dB under the voice's speech RMS
rms = lambda x: np.sqrt(np.mean(x[np.abs(x) > 0.02] ** 2)) if np.any(np.abs(x) > 0.02) else 1e-9
full = lambda x: np.sqrt(np.mean(x[: len(voice)] ** 2))  # music is continuous, so no speech gate
music *= rms(voice) / full(music) * 10 ** (-12 / 20)
level = f"music sits {20 * np.log10(full(music) / rms(voice)):.1f} dB under voice"
if CFG["bed"] == "none": music[:] = 0; level = "no music bed"
mix = music.astype(np.float32)
mix[:len(voice)] += voice
b0 = int(shot_t(CFG["boom_shot"]) * SR); mix[b0:b0 + bn] += (boom * rms(voice) * 1.6)[: N - b0]
for kind, k, *off in CFG["sfx"]:
    s = {"bell": bell, "poof": poof, "thud": thud, "chime": chime}[kind](); at = shot_t(k) + (off[0] if off else 0); s0 = int(at * SR); n = min(len(s), N - s0)
    mix[s0:s0 + n] += s[:n] * rms(voice) * 1.3; note += f" | {kind} at {at:.2f}s"
mix /= max(1.0, np.abs(mix).max() / 0.95)
sf.write(OUT / "music.wav", music, SR); sf.write(OUT / "mix.wav", mix, SR)
print(f"s{ID}: mix {len(mix)/SR:.1f}s | {level} | boom at {shot_t(CFG['boom_shot']):.2f}s{note}")
