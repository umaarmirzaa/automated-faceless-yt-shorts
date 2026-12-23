---
name: automated-faceless-yt-shorts
description: >
  Make narrated vertical shorts from an idea to an upload-ready MP4, entirely in code: script, shot list, 3D scenes,
  camera moves, colour, a free local AI voice, word-synced captions, music, checks, title, description and hashtags.
  Built around Roblox-style block-character stories ("In this town, ..."), and also makes space, science, history,
  size-comparison, product, paper cut-out, neon-loop and satisfying-motion videos. Use when someone wants an animated
  short for YouTube Shorts, TikTok or Reels, a 4K still or thumbnail of a scene, wants to write or fix a script, shot,
  camera, character, voice or render in this format, or wants to check or publish a finished short.
  Trigger: /automated-faceless-yt-shorts, "make a Roblox-style short", "in this town short", "make the next short".
---

# Automated Faceless YT Shorts

One short is a 40 to 45 second first-person fable about a town with one strange rule. Every frame is drawn by code
(three.js in headless Chrome), so there are no AI-generated images, no game recording and no per-video cost.
The same pipeline makes other kinds of videos too: only the script style and the world on screen change.

The bundled engine is in `studio/`. The details are in `references/`; read each one when you reach its step.

| Step | Read first |
|---|---|
| Idea, script, shot list | [references/story.md](references/story.md) |
| Camera positions and moves | [references/camera.md](references/camera.md) |
| Characters, sets, colour, light, captions | [references/look.md](references/look.md) |
| Narration, moods, music, sound effects | [references/voice-music.md](references/voice-music.md) |
| Space, science, history, product, paper, neon, comparisons: anything that is not a block-character story | [references/other-styles.md](references/other-styles.md) |
| Checking frames and the final file | [references/checks.md](references/checks.md) |
| Title, description, hashtags, audience, upload | [references/publishing.md](references/publishing.md) |

## Setup (once)

1. Copy `studio/` into the user's own project folder and work there. Never build inside the installed skill: an update would overwrite the work.
2. Needs Node 22+, Python 3.10 to 3.13 (the voice package does not support 3.14 yet), ffmpeg on PATH, Google Chrome, and `pip install kokoro-onnx faster-whisper soundfile numpy`.
3. Two voice model files go in `~/.cache/kokoro` (or set `KOKORO_DIR`). The README has the download commands. Ask before downloading.
4. Change `@yourchannel` in `index.html` to the user's handle.
5. Prove the setup: `node render.mjs 1 check`, then `node render.mjs 1 sheet`, and look at `out/s01/contact.jpg`. The worked example ships with its word timings, so this runs before the voice is installed.

Environment variables: `CHROME` (browser path), `SCRIPTS_DIR` (script notes, default `studio/scripts`), `KOKORO_DIR` (voice models), `POST=0` (draft look: 30 fps, no glow or blur, files named `*.flat.*`), `SCALE=2` (4K, 2160 x 3840; meant for stills).

## The pipeline

`NN` is the short's number. Run everything from `studio/`. Numbers 1 to 9 are kept for the bundled samples, so start at 10.
Want to see a scene before there is a voice? Write the note's shot list and skip step 3: the timings are then guessed from the script, and steps 4 to 8 work.

| # | Step | Command | Move on when |
|---|---|---|---|
| 1 | Write `scripts/NN title.md` | | The rule is visible, the save comes from the rule, the user likes it |
| 2 | Check the script | `python check_scripts.py` | No ERROR, no warning you can't explain |
| 3 | Voice | `python -P voice.py NN` | Whisper match above 90%, and it has been listened to |
| 4 | Timeline | `node render.mjs NN prep` | At most 45 s |
| 5 | Stage the shots in `sNN.js` | | Every shot has a stage and a camera |
| 6 | Camera check | `node render.mjs NN check` | 0 problems, every warning looked at |
| 7 | Contact sheet | `node render.mjs NN sheet` | You looked at `contact.jpg` and every shot reads |
| 8 | Shot frames | `node render.mjs NN shots "1,2,3"` | The start, middle and end of each shot are clean |
| 9 | Music and mix | `python -P music.py NN` | The voice is clearly on top |
| 10 | **One** final render | `node render.mjs NN video` | Run it in the background; allow 6 to 12 minutes |
| 11 | Final check | `node render.mjs NN frames` | Every frame of the finished MP4 passes [checks.md](references/checks.md) |
| 12 | Publish | | The user approved the title, text, audience setting and visibility |

Steps 6 to 8 already show the final look. Find and fix everything there, because the full render is the slow part. Render a second time only for a defect found in step 11.

## A scene file

`sNN.js` sets up the cast and sets once, then gives every shot two functions of time:

```js
import { K, M, bx, rbx, dyn, show, on, particles, fall, finish } from './anime.js';
const { avatar, put, clamp, lerp, ease } = K;

const hero = avatar({ skin: '#f2cfb0', hair: '#2a1a14', style: 'tousled', eyes: 'anime', iris: '#3a7ac8',
                      outfit: 'hoodie', shirt: '#3f9a6a', accent: '#ffffff', pants: '#2d3b55', scale: 0.8, shadow: 0 });
const X = K.CR.x, Z = K.CR.z - 8;   // the classroom, in front of the whiteboard

const S = [];                   // S[1] is row 1 of the shot list
S[1] = {
  stage: (s, u, t) => put(hero, { x: X, z: Z, face: u < 0.5 ? 'neutral' : 'shock', t }),
  cam:   (s, u, t) => on(u, [X, Z], 'bust', { az: 0.3, s: 0.8, t }),
};

finish(S, { look: k => 'day', fillAt: k => 0.6, hl: { rule: '#ffd53a' } });
```

- `s` = seconds since the shot began, `u` = 0 to 1 through the shot, `t` = seconds since the video began.
- **Everything must be a pure function of time.** No `Math.random()`, no counters, no state carried between frames. Frames are drawn out of order during checks. Use `hsh(i, k)` for repeatable randomness.
- Everyone and everything in a shot is placed by that shot's `stage`. Actors that are not `put` are hidden; `dyn` props that are not `show`n are hidden.
- `studio/s01.js` with `studio/scripts/01 Fear Makes You Shrink.md` is a complete 20-shot example. Read both before writing a first short.
- `node render.mjs NN still 1.5` draws the frame at 1.5 seconds. Add `SCALE=2` in front for a 4K picture.

## Rules that are never skipped

1. **Original only.** Take a theme or a feeling from what inspires you, never a plot, line, character, name, logo or voice.
2. **Look at the pictures.** A passing camera check does not mean a good frame. Open the contact sheet, the shot frames and the final frames.
3. **One final render**, after all the quick checks pass.
4. **Ask before publishing.** Show the exact title, description, hashtags, audience verdict and visibility, and wait for a clear yes.
5. **Rights.** Use only music, sounds and voices the user has the right to use. The built-in synth bed is safe to use.
6. **Say what is weak.** Report soft shots and skipped checks plainly instead of calling the short perfect.
7. **No secrets in files.** Keys, tokens, passwords, folder IDs and account IDs stay in the user's own connector or environment, never in a script note or scene file.
