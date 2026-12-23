# Automated Faceless YT Shorts

A Claude skill that turns one idea into an upload-ready vertical video: script, shot list, 3D scenes, camera, voice, captions, music, checks, title and hashtags.

Every frame is drawn by code on your own computer. There is no game recording, there are no AI-generated images, and nothing to pay for besides Claude. It is built around block-character stories ("In this town, when you're scared, you shrink"), and the same engine also makes space, science, paper cut-out and neon videos.

**On this page:** [What it can make](#what-it-can-make) · [What you need](#what-you-need) · [Install](#install) · [Check that it works](#check-that-it-works) · [Use it with Claude](#use-it-with-claude) · [Make one by hand](#make-one-by-hand) · [How it's made](#how-its-made) · [Commands and settings](#commands-and-settings) · [Speed, size and cost](#speed-size-and-cost) · [Problems and fixes](#problems-and-fixes) · [Good to know](#good-to-know)

## What it can make

All pictures are 4K (2160 x 3840). Click one to see it full size.

### Block-character stories

Moments from finished shorts, redrawn in 4K with the engine in this repository.

<table>
  <tr>
    <td width="25%"><img src="gallery/story-shrink.jpg" width="100%" alt="A boy in a green shirt comforts his tiny sister next to a giant red button"></td>
    <td width="25%"><img src="gallery/story-ice-beast.jpg" width="100%" alt="A girl with the number 98 over her head in front of a huge ice monster"></td>
    <td width="25%"><img src="gallery/story-tournament.jpg" width="100%" alt="A young fighter in an arena with rows of golden shadows behind him"></td>
    <td width="25%"><img src="gallery/story-mirror.jpg" width="100%" alt="A boy looks into a mirror at night and his reflection stands differently"></td>
  </tr>
  <tr>
    <td>"When you're scared, you shrink." <b>The full example in this repository.</b></td>
    <td>"Everyone gets a rank on their tenth birthday."</td>
    <td>"Everyone who believes in you stands behind you as a golden shadow."</td>
    <td>"Everyone covers their mirrors at nine. Nobody says why."</td>
  </tr>
</table>

<table>
  <tr>
    <td width="25%"><img src="gallery/story-stone.jpg" width="100%" alt="A boy whose body has turned to grey stone, with a counter that says 81 percent"></td>
    <td width="25%"><img src="gallery/story-flowers.jpg" width="100%" alt="Two teenagers holding flowers on a pier at dusk, petals all around"></td>
    <td width="25%"><img src="gallery/story-chocolate.jpg" width="100%" alt="A mayor in a top hat smiles with broken teeth in front of a chocolate shop"></td>
    <td width="25%"><img src="gallery/story-chase.jpg" width="100%" alt="A boy runs through a narrow market in front of an ambulance"></td>
  </tr>
  <tr>
    <td>"If you hate someone, you slowly turn to stone."</td>
    <td>"Every feeling you hide grows as a flower on you."</td>
    <td>"Everyone eats only chocolate."</td>
    <td>"Every kid gets a jetpack at twelve."</td>
  </tr>
</table>

### Other kinds of videos

The text under each picture is the request it started from. Claude built each one with this skill and improved it over several rounds of looking at the picture. They are single opening shots: no full video has been made in these styles yet.

<table>
  <tr>
    <td width="25%"><img src="gallery/other-saturn.jpg" width="100%" alt="Saturn with its rings fills the night sky over a calm lake"></td>
    <td width="25%"><img src="gallery/other-blood.jpg" width="100%" alt="Red blood cells, gold platelets and white threads close a cut inside a blood vessel"></td>
    <td width="25%"><img src="gallery/other-paper-fox.jpg" width="100%" alt="A paper cut-out fox pulls the moon on a string over blue paper hills"></td>
    <td width="25%"><img src="gallery/other-neon.jpg" width="100%" alt="A wet street at night with a neon cat sign and a noodle stand"></td>
  </tr>
  <tr>
    <td>"Make a space short about what the night sky would look like if Saturn were as close as the Moon."</td>
    <td>"Make a science short about what your blood cells do when you cut your finger."</td>
    <td>"Make a paper cut-out bedtime story about a fox who borrows the moon."</td>
    <td>"Make a rainy neon street loop for my lo-fi music channel."</td>
  </tr>
  <tr>
    <td><a href="skills/automated-faceless-yt-shorts/studio/s02.js"><code>s02.js</code></a></td>
    <td><a href="skills/automated-faceless-yt-shorts/studio/s03.js"><code>s03.js</code></a></td>
    <td><a href="skills/automated-faceless-yt-shorts/studio/s04.js"><code>s04.js</code></a></td>
    <td><a href="skills/automated-faceless-yt-shorts/studio/s08.js"><code>s08.js</code></a></td>
  </tr>
</table>

There are also recipes for history, product shots, size comparisons and satisfying motion in [other-styles.md](skills/automated-faceless-yt-shorts/references/other-styles.md). It is **not** the right tool for real people's faces, lifelike humans or live footage.

## What you need

| What | Why | Check it | Get it on Windows |
|---|---|---|---|
| [Claude Code](https://claude.com/claude-code) | Runs the skill | `claude --version` | See the link |
| [Node](https://nodejs.org) 22 or newer | Draws the frames | `node --version` | `winget install OpenJS.NodeJS.LTS` |
| [Python](https://python.org) **3.11 to 3.13** | Voice and music. The voice package does not support 3.14 yet | `python --version` | `winget install Python.Python.3.13` |
| [ffmpeg](https://ffmpeg.org) | Builds the video file | `ffmpeg -version` | `winget install Gyan.FFmpeg` |
| Google Chrome | The 3D world runs inside it, hidden | Open it once | `winget install Google.Chrome` |
| About 1.1 GB of disk | Voice 354 MB, Whisper about 465 MB, Python packages about 300 MB | | |

You do **not** need a graphics card, an API key or a paid voice. A Google account is only needed to upload the finished video.

Tested on Windows 11 with Node 24, Python 3.13 and ffmpeg 9. The paths for Mac and Linux are in the code, but nobody has tested them yet.

## Install

**1. The skill.** In Claude Code:

```
/plugin marketplace add umaarmirzaa/automated-faceless-yt-shorts
/plugin install automated-faceless-yt-shorts@automated-faceless-yt-shorts
```

Or copy the folder `skills/automated-faceless-yt-shorts` into `~/.claude/skills/`.

**2. The voice**, once. On Windows (PowerShell):

```powershell
pip install kokoro-onnx faster-whisper soundfile numpy

mkdir "$HOME\.cache\kokoro" -Force
curl.exe -L -o "$HOME\.cache\kokoro\kokoro-v1.0.onnx" https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl.exe -L -o "$HOME\.cache\kokoro\voices-v1.0.bin" https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
```

On Mac, Linux or Git Bash:

```bash
pip install kokoro-onnx faster-whisper soundfile numpy

mkdir -p ~/.cache/kokoro
curl -L -o ~/.cache/kokoro/kokoro-v1.0.onnx https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
curl -L -o ~/.cache/kokoro/voices-v1.0.bin https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
```

Whisper, which finds the time of every word, downloads itself the first time you make a voice.

**3. Your own folder.** Copy the `studio` folder into your own project and work there, so an update of the skill can't overwrite your videos. In your copy, change `@yourchannel` in `index.html` to your handle.

## Check that it works

The example short comes with its word timings, so you can test the pictures before you install the voice. From the `studio` folder:

```bash
node render.mjs 1 check
```

```
timeline: 20 shots, 40.789s, shot length 0.88-4.87s (avg 2.04)
warn: shot 17 u=0: view crossed by a person (fine if it's a deliberate foreground)
camera check: 0 problems, 1 warnings
```

```bash
node render.mjs 1 sheet
```

This writes one picture per shot to `out/s01/contact.jpg`. It should look like this:

![The 20 shots of the example short](gallery/example-sheet.jpg)

Then make the whole video. The last step takes about 8 minutes:

```bash
python -P voice.py 1         # the voice, and the time of every word
node render.mjs 1 prep       # the timeline: where each cut goes
python -P music.py 1         # music, effects and the mix
node render.mjs 1 video      # out/s01/01.mp4
```

## Use it with Claude

Say what you want in plain words. Claude follows the steps in [`SKILL.md`](skills/automated-faceless-yt-shorts/SKILL.md) and stops where the decision is yours.

| You say | What happens | You check |
|---|---|---|
| "Give me 10 ideas for a short about a town with one strange rule." | Ideas, each tested: can you see the rule with the sound off, and does the rule itself save the day? | Pick one |
| "Write the script for number 4." | A note with about 150 words, a shot list, a title, a description and 10 hashtags | Read it aloud |
| "Make the voice." | Narration, with moods such as `hush` and `shout`, and the time of every word | Listen to it |
| "Build the shots and show me the contact sheet." | Characters, places, camera and light for every shot, then the camera check | Can you follow the story without sound? |
| "Shot 7 is boring. Go closer and tilt the camera." | Only that shot changes and is drawn again, in seconds | Look at it |
| "Render it." | One final video, then every second of it is looked at | Watch it once with sound |
| "Get it ready for YouTube." | Title, description, tags, and the made-for-kids questions answered honestly | **Nothing is uploaded until you say yes** |

You can also ask for one piece only:

- *"Make a 4K picture of Saturn over a lake for my thumbnail."*
- *"Check this script and tell me the weakest line."*
- *"Make a paper cut-out opening shot about a whale in a teacup."*
- *"The captions are too low. Move them up."*

## Make one by hand

A short is two files with the same number: a note with the words, and a scene with the pictures. Numbers 1 to 9 are kept for the samples, so start at 10.

**`scripts/10 My First Short.md`**

````markdown
# 10 · My First Short

## Script
```text
In this town, everyone walks backwards. I'm the only one who looks where he's going. So I saw it first.
```

## Shot list
| # | VO | Shot |
|---|---|---|
| 1 | In this town, everyone walks backwards. | Two people walk past backwards, a boy watches |
| 2 | I'm the only one who looks where he's going. | The boy walks towards us |
| 3 | So I saw it first. | Close on his face: shock |
````

**`s10.js`**

```js
import { K, on, finish } from './anime.js';
const { avatar, put } = K;

// the cast
const hero = avatar({ skin: '#f2cfb0', hair: '#2a1a14', style: 'tousled', eyes: 'anime', iris: '#3a7ac8',
                      outfit: 'hoodie', shirt: '#3f9a6a', scale: 0.8, shadow: 0 });
const ann = avatar({ skin: '#c98b5e', hair: '#8a3a1c', style: 'bobcut', shirt: '#e0a824', shadow: 0 });
const bob = avatar({ skin: '#e8b48a', hair: '#5a3a1e', style: 'short', shirt: '#c0392b', scale: 1.1, shadow: 0 });

const X = K.FD.x + 5, Z = K.FD.z - 7;    // the school field
const S = [];                            // S[1] is row 1 of the shot list

// s = seconds into the shot, u = 0 to 1 through the shot, t = seconds into the video
S[1] = {
  stage: (s, u, t) => {
    put(ann, { x: X + 4 - s * 2, z: Z - 3, ry: Math.PI / 2, walk: 0.6, phase: -s * 8, face: 'smile', t });
    put(bob, { x: X - 4 + s * 2, z: Z - 5.5, ry: -Math.PI / 2, walk: 0.6, phase: -s * 8, t });
    put(hero, { x: X + 0.4, z: Z + 1, face: 'frown', t });
  },
  cam: (s, u, t) => on(u, [X, Z - 1], 'wide', { az: 0.25, push: 0.9, t }),
};
S[2] = {
  stage: (s, u, t) => put(hero, { x: X, z: Z - 4 + s * 1.5, walk: 0.5, phase: s * 8, face: 'smile', t }),
  cam: (s, u, t) => on(u, [X, Z - 2], 'full', { az: -0.3, s: 0.8, t }),
};
S[3] = {
  stage: (s, u, t) => put(hero, { x: X, z: Z, face: u < 0.35 ? 'neutral' : 'shock', t }),
  cam: (s, u, t) => on(u, [X, Z], 'face', { az: 0.15, s: 0.8, push: 0.75, t }),
};

finish(S, { look: k => k === 3 ? 'dawn' : 'day', fillAt: k => 0.6, hl: { backwards: '#ffd53a', first: '#ff8d8d' } });
```

Run `node render.mjs 10 check`, then `node render.mjs 10 sheet`. No voice is needed yet: the timings are guessed until you make one. You get this:

![The three shots of the small example](gallery/first-short.jpg)

The [camera guide](skills/automated-faceless-yt-shorts/references/camera.md) has every shot size and tested camera positions for each room. The [look guide](skills/automated-faceless-yt-shorts/references/look.md) has the characters, faces, poses, places and colours.

## How it's made

```mermaid
flowchart TB
  subgraph plan ["1. Words"]
    direction LR
    A[Idea] --> B["Script note<br>words and shot list"] --> C["voice.py<br>speaks it and finds<br>the time of every word"] --> D["prep<br>puts a cut on the first<br>word of each row"]
  end
  subgraph pictures ["2. Pictures"]
    direction LR
    E["sNN.js<br>who, where and camera<br>for every shot"] --> F["check, sheet, shots<br>look at it and fix it"]
  end
  subgraph finish ["3. Finish"]
    direction LR
    G["music.py<br>music, effects, mix"] --> H["video<br>60 pictures a second"] --> I["frames<br>look at it again"] --> J[You upload it]
  end
  plan --> pictures --> finish
```

**The story.** One town, one strange rule, told as "I" by the person who is worst at it. The thing everyone laughs at is the only thing that saves them. At most 45 seconds, about 150 words. [Story guide](skills/automated-faceless-yt-shorts/references/story.md)

**The voice.** [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) speaks each sentence on your computer: voice `am_adam`, 1.18 times normal speed, 1.5 semitones higher. The pauses are cut to 0.07 seconds. Whisper then listens to the result and writes down when each word is said, so captions and cuts land on the right word. [Voice and music guide](skills/automated-faceless-yt-shorts/references/voice-music.md)

**The pictures.** `render.mjs` opens a hidden Chrome window that holds a small 3D world made with [three.js](https://threejs.org): a town, a school, houses, shops, and block characters with faces and hair. For every frame it asks one question: *what does the world look like at this second?* It places the people, moves the camera, sets the light, adds glow and lens blur, puts the caption on top, and sends the picture to ffmpeg.

**Why checks are fast.** A frame depends only on its time, never on the frame before it. So any moment can be drawn alone, in seconds, and it will look the same in the final video. You find the mistakes first and do the slow render once.

**The look.** Eight light moods (`day`, `gold`, `dawn`, `autumn`, `flat`, `rain`, `storm`, `night`) follow the story: warm at the start, cold in the middle, warm at the end. Captions are short phrases of up to three words, with the important words in colour. [Look guide](skills/automated-faceless-yt-shorts/references/look.md)

**The sound.** The music is made by code too, so it isn't anyone else's song. It sits 12 dB under the voice, with a low boom on the rule and one beat of silence at the biggest moment.

**The checks.** A script checker, a camera check that finds a camera inside a wall or a blocked view, a contact sheet, and one picture for every second of the finished file. [Checks guide](skills/automated-faceless-yt-shorts/references/checks.md)

## Commands and settings

Run them from the `studio` folder. `NN` is the number of the short.

| Command | What it does | Result |
|---|---|---|
| `python check_scripts.py` | Checks every script note: words, length, moods, hashtags | On screen |
| `python -P voice.py NN` | Speaks the script and finds the time of every word | `out/sNN/voice.wav`, `words.json` |
| `node render.mjs NN prep` | Builds the timeline | `out/sNN/timeline.json` |
| `node render.mjs NN check` | Looks for camera problems in every shot | On screen |
| `node render.mjs NN sheet` | One picture per shot | `out/sNN/contact.jpg` |
| `node render.mjs NN shots "2,7"` | Start, middle and end of the shots you list | `out/sNN/shots.jpg` |
| `node render.mjs NN still 12.5` | One picture at 12.5 seconds | `out/sNN/still.jpg` |
| `python -P music.py NN` | Music, effects and mix | `out/sNN/mix.wav` |
| `node render.mjs NN video` | The final video | `out/sNN/NN.mp4` |
| `node render.mjs NN frames` | One picture per second of the final video | `out/sNN/frames.jpg` |

| Setting | What it does |
|---|---|
| `SCALE=2` | Draws in 4K. Meant for `still`: a full 4K video has not been tested |
| `POST=0` | Draft look: 30 frames a second, no glow or blur |
| `CHROME` | Full path of Chrome, if it is not found |
| `KOKORO_DIR` | Folder with the voice files, if not `~/.cache/kokoro` |
| `SCRIPTS_DIR` | Folder with your script notes, if not `studio/scripts` |

A 4K picture in PowerShell: `$env:SCALE=2; node render.mjs 1 still 32.7`. In bash: `SCALE=2 node render.mjs 1 still 32.7`.

## Speed, size and cost

Measured with the example on a normal laptop (Intel i5-1135G7, no graphics card, 16 GB of memory):

| Step | Time |
|---|---|
| Camera check | 2 seconds |
| Contact sheet, 20 shots | 10 seconds |
| One 4K picture | 4 seconds |
| Voice and word times | about 2 minutes |
| Music and mix | 7 seconds |
| Final video, 41 seconds at 60 frames a second | 8 minutes |

The finished file is 1080 x 1920, H.264 with AAC sound, 24 MB. A video costs nothing to make, apart from your Claude plan.

## Problems and fixes

| You see | Do this |
|---|---|
| `pip` finds no version of `kokoro-onnx` | Your Python is too new or too old. Use 3.11 to 3.13 |
| `Chrome not found` | Set `CHROME` to the full path of the Chrome program |
| `kokoro-v1.0.onnx not found` | Download the two voice files (see [Install](#install)), or set `KOKORO_DIR` |
| `no words.json yet, so the timings are a guess` | Normal before the voice exists. Run `voice.py` before the final video |
| `shot list has 150 words, voice has 152` | The note changed after the voice was made. Run `voice.py` again |
| `the scene did not load` | There is a mistake in `sNN.js`. The next line names it |
| `no mix.wav yet` | Run `voice.py`, `prep` and `music.py` first |
| The captions look different on Linux | They use Arial Black. Install it, or change the font in `index.html` and `kit.js` |

## What's in this repository

```
README.md                      this page
gallery/                       the pictures on this page
skills/automated-faceless-yt-shorts/
  SKILL.md                     the steps Claude follows
  references/
    story.md                   story shape, idea tests, prompts, the script format
    camera.md                  shot sizes, camera moves, tested positions for every room
    look.md                    characters, faces, poses, places, colours, light, captions
    voice-music.md             voice settings, moods, music, sound effects
    other-styles.md            space, science, paper, neon, products and more
    checks.md                  what to look at, and what makes a frame fail
    publishing.md              title, description, hashtags, made for kids, uploading
  studio/                      the engine: 3D world, renderer, voice, music
    scripts/                   the script notes
    s01.js                     the full example, 20 shots
    s02.js s03.js s04.js s08.js   the four other-style shots above
```

## Good to know

- **Not connected to Roblox or YouTube.** The look is Roblox-*style* and built from scratch. Nothing is recorded in Roblox or taken from it.
- **No music is included** besides the music the code makes. Use other music only if you have the rights to it.
- **No accounts, keys or passwords** are in this repository.
- **Uploading is up to you.** The skill prepares the text and asks before anything goes public. Block characters and simple stories can count as made for kids on YouTube, so read [that part](skills/automated-faceless-yt-shorts/references/publishing.md) before your first upload.
- **The voice speaks English.** It has no emotion setting, so feelings come from speed, pitch, loudness and pauses.
- **Write your own stories.** The example is there to learn from, not to upload again.
- **Look at the pictures.** The checks catch a camera inside a wall. They can't tell you that a shot is boring.

## Licence and credits

MIT, see [LICENSE](LICENSE).

Included: [three.js](https://threejs.org) r169 (MIT). Downloaded separately: [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0), [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT), [faster-whisper](https://github.com/SYSTRAN/faster-whisper) (MIT) and [Whisper](https://github.com/openai/whisper) (MIT).
