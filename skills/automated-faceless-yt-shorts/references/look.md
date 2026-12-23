# Look: characters, sets, colour, light, captions

## Contents
- The target look · Characters · Poses · Faces · Story effects on a body
- Sets · Props and particles · Light and colour · Glow and blur · Captions · Overlays · Safe areas

## The target look

Rounded plastic block people with sculpted glossy hair and big readable faces, in bright toy-like sets, with soft shadows, a blurred background and a slow handheld camera. It should read on a phone, in one second, with the sound off.

- Main characters differ in **silhouette** first (hair, height), then in one strong shirt colour each. Keep that colour for the whole short, and use it for their name in the captions.
- Mix warm and cool: a warm face on a cool background, or the other way round.
- Faces are never backlit. If a face is dark, raise `fillAt` for that shot.
- Before staging anything, put the whole cast in one close-up and look at them.

## Characters: `avatar({...})`

| Option | Values |
|---|---|
| `scale` | adult man 1.15, adult 1.0 to 1.1, teen 0.9 to 1.0, child 0.8, small child 0.62 |
| `skin` | `#f2cfb0` `#f4d6c4` `#e8b48a` `#c98b5e` `#8d5a3b` `#6b4430`; classic block yellow `#f5cd30` |
| `style` (hair) | Sculpted, for main characters: `tousled` `layered` `straightlong` `bobcut` `sidepart` `wolf` `messyfringe` `messy` `hime` `swept` `curlwig`. Simple, for extras: `short` `bob` `pony` `curly` `spiky` `long` |
| `hair`, `hair2` | Root colour, and an optional second colour for the tips |
| `outfit` + `accent` | `heart` `stripes` `knit` `jacket` `hoodie` `bandtee` `uniform` `cardigan` `sailor` `leather` |
| `shirt`, `pants` | Any colour. With no outfit the shirt is plain |
| `eyes`, `iris` | `anime` for the hero and other leads, `soft` or `calm` for adults, `glasses`, `dot` for extras |
| `faceOpts` | `'shade'` puts the fringe's shadow on the forehead, `'specs'` thin glasses, `'specs shade'` both |
| `acc` | `['bow']`, `clip`, `headphones`, `beret`, `choker`, `hood` |
| `hat` | `cap` `hard` `top` `net` `fire` |
| `round`, `slim` | A smooth head, a narrower body: a softer anime figure |
| `shadow` | Use 0. It is a stylised long ground shadow for stories about shadows |

Avoid `spikeboy` hair: at phone size it reads as twigs. `animeStyle(actor)` straight after `avatar()` gives flat cel shading with an ink outline; use it for the whole cast or nobody.

## Poses: `put(actor, {...})`

| Field | Meaning |
|---|---|
| `x, z, y` | Position. `y` defaults to the ground |
| `ry` | Turn in radians: 0 faces +z (the usual camera side), `Math.PI/2` faces +x |
| `face` | An expression from the next table |
| `talking: true, talkRest: 'sad'` | Moves the mouth between `face` and `talkRest` |
| `walk`, `phase` | Stride size 0 to 1, and the step clock, usually `s * 8` for a walk, `s * 16` for a run |
| `armL`, `armR` | Swing: -0.5 relaxed forward, -1.5 straight ahead, -2.9 overhead |
| `armLz`, `armRz` | Spread: positive `armLz` and negative `armRz` move the arms away from the body |
| `sit: true, seatY` | Sits with the hips at `seatY` |
| `lie: true` | On the back |
| `nod`, `look`, `tilt` | Head down/up, left/right, sideways. Keep `nod` at or under 0.25 in close-ups |
| `shadow: 0` | No long shadow |

The actor's left arm is on +x, so it appears on the **right** of the picture from the front.

Life in a still shot: a tiny tremble `x + Math.sin(t * 38) * 0.03` for fear, a slow `tilt`, `talking`, a face change at `u > 0.5`. Blinking and camera sway are automatic.

## Faces

`neutral` `smile` `content` `grin` `laugh` `sad` `frown` `determined` `shock` `urgent` `talk` `yell` `tired` `sleep` `sweat` `cool`

Use one clear expression per shot, and change it when the line turns. A short with the same face in every shot looks dead.

## Story effects on a body

| Effect | How |
|---|---|
| Shrink or grow | `a.scale = s; a.root.scale.setScalar(s)` inside `stage`. Reset it in every shot the actor is in |
| Freeze | `addFrost(a)` once, then `put(a, { frost: 0..1 })` |
| Turn to stone from the feet up | `addStone(a)` once, then `put(a, { stone: 0..1 })` |
| Glow, or fade to a silhouette | `addGlow(a)` once, then `glow: 0..1` or `dim: 0..1` |
| Something held or worn | `prop(a, 'crown', mesh, 'head')` once, then `props: ['crown']` in the shots that show it |
| Cape, badge, shirt number, flame | `cape`, `emblem`, `numberTex` with `shirt`, `flame` with `flick` (anime.js) |
| Ghostly figure | `wraith()` from wraith.js |

## Sets

Ready-made places are exported from kit.js as centre points. Stand actors relative to them.

| Name | Place | Name | Place |
|---|---|---|---|
| `CR` | Classroom, seats in `SEATS3` | `HL` | School corridor with lockers |
| `KT` | Kitchen | `FD` | Sports field with a goal and a school |
| `SH` | Shop | `STR` | High street with shopfronts |
| `LV` | Living and dining room | `HSE` | House with a red door |
| `BR` | Bedroom | `CF` | Cafe |
| `CN` | Cinema | origin | The old town: square, town hall, school, river and bridge |

The rooms are **closed boxes**, with solid walls (width x depth: classroom 26 x 26, kitchen, shop and living room 26 x 22, cafe 26 x 20, bedroom 20 x 18, cinema 30 x 30, the corridor about 10 deep). The camera has to stand inside, so use `face`, `bust` and `waist` there. If a whole shot gives "view crossed by a building" and the frame is one flat colour, the camera is outside the wall. The exact centre of a room is usually furniture: in the classroom the free floor is at `K.CR.z - 8`, in front of the whiteboard.

`arena.js` adds stadium stands with `stand(...)` and fills them with `fans(...)` (modes `sit` `cheer` `chant` `cover` `stand`).

**Building your own set** is normal, and best for the main location. Pick an empty area (for example x 1200, z 900), leave 100 units between sets, and:

- Leave the camera side open. Kit rooms are only about 20 units deep.
- Wrap walls and big furniture in `K.solid(...)` so the camera check knows about them.
- Give the background layers: floor, one mid object, wall, something beyond the window.
- Name colours once at the top and reuse them: one main, one contrast, one accent.
- Never put two faces at exactly the same depth. They flicker. Offset by 0.02 or more.
- `signTex` cuts long text off without a warning. Widen its canvas: `signTex('FRIDAY ONLY', bg, fg, 768, 144)`.

## Props and particles (anime.js)

`bx` box, `rbx` rounded box, `sph`, `cyl`, `cone`, `plane`, `grp`, `textPlane`. Materials: `M(colour)` normal, `GM(colour, k)` glowing, `BM(colour)` flat and unlit.

Register a prop with `dyn(...)` and it is hidden in every shot that doesn't call `show(prop, x, y, z, ry, scale)`.

`particles(n, [w, h, d], [materials])` with `fall(p, t, [x, z], { r, h, speed, drift, spin, floor })` makes rain, snow, petals, confetti, dust, tears and sweat:

| | size | n | speed | drift | spin |
|---|---|---|---|---|---|
| Rain | 0.05, 0.6, 0.05 | 90 | 11 | 0 | 0 |
| Dust in light | 0.07 cubes | 40 | 0.4 | 0.4 | 0 |
| Tears | 0.07, 0.2, 0.07 | 6 | 1.4 | 0 | 0 |
| Petals or confetti | 0.2, 0.02, 0.15 | 60 | 1.5 to 3 | 0.8 | 2 |

## Light and colour

Pick a look per shot with `look: k => ...` in `finish`.

| Look | Sky top / middle / horizon | Sun | Exposure | Use |
|---|---|---|---|---|
| `day` | `#3f9bf0` `#8fd0ff` `#d9f1ff` | `#fff0d4` 3.7 | 1.1 | Default, happy |
| `gold` | `#5a9ae0` `#ffd69a` `#ffeccb` | `#ffd08a` 3.3 | 1.1 | Memories, endings |
| `dawn` | `#33549b` `#e89a72` `#ffd59c` | `#ffb27a` 2.6 | 1.08 | Goodbyes, hope |
| `autumn` | `#6a8ac0` `#f0b878` `#ffdcb0` | `#ffb066` 3.0 | 1.08 | Nostalgia |
| `flat` | `#8b929e` `#aab0ba` `#c6cad1` | `#e8ecf4` 1.4 | 1.0 | Sad, empty |
| `rain` | `#2a3550` `#53627f` `#8a97ad` | `#c4d4ff` 1.7 | 1.08 | Grief, tension |
| `storm` | `#1c1030` `#4a2f66` `#8a6a9a` | `#cdb4ff` 1.8 | 1.08 | Danger, magic |
| `night` | `#0a1430` `#1b2d5e` `#3a5590` | `#b8cbff` 2.0 | 1.3 | Night that stays blue and readable, never black |

- `setLook('dawn', 'day', 0.4)` inside `stage` blends two looks.
- `fillAt: k => 0.6` is a warm light (`#ffe9d6`) that follows the camera: 0.5 to 0.7 by day, 1.0 to 1.3 at night, 0 for a silhouette.
- Let the look follow the story: warm start, cold or dark middle, warm ending.
- Point lights for lamps and fire: `new THREE.PointLight('#ffd7a0', 90, 30)`. Set their intensity to 0 in `reset` and turn them on per shot.
- The final grade is in `index.html`: saturation 1.14, contrast 1.06, and a soft dark vignette `rgba(10,5,20,.42)`.

Reliable character colours: green `#3f9a6a`, orange `#ffb23a`, blue `#2c5f9a`, red `#c0392b`, purple `#8e44ad`, yellow `#e0a824`, dark trousers `#2d3b55`.

## Glow and blur

Defaults in `K.POSTFX`: glow strength 0.5, radius 0.55, threshold 1.6 (2.4 when anime.js is loaded, so glossy hair doesn't flare), lens aperture 0.0002, max blur 0.008. Focus follows whatever the camera looks at.

- Only things that should glow may glow: lamps, magic, trophies, windows at night. Raise the threshold above the brightest lit surface, then push the glowing thing past it with `GM(colour, 3)`.
- White walls or snow look hazy? The threshold is too low.
- Hide any glowing object closer than about 2.6 units to the lens.
- Per shot: `S[k].post = { dof: false }`, `{ dof: { aperture: 0.0003 } }` or `{ bloom: { strength: 0.3 } }`. Turn blur off for wide shots where everything matters.

## Captions

Default with `finish()`: phrases of up to 3 words, capitals, Arial Black 78 px, white with a dark shadow, top at 1330 px, popping in on the first word. Keywords take a colour from `hl`:

```js
hl: { shrink: '#8ec5ec', scared: '#c9a8ff', sol: '#7fe0a8' }   // lowercase words, no punctuation
```

- 6 to 10 coloured words: the rule's verb, the main feeling, the names (in their shirt colour), the turn word.
- One colour per idea for the whole short.
- A phrase never runs across a comma or full stop in the script, and longer parts are split evenly. If a line still reads badly, change the punctuation in the script or the `group` size.
- `S[k].sub = 'a quiet second line'` adds an italic line under the caption.
- The older style (one lowercase word at a time, 138 px, black outline) appears when a scene calls `K.run(S, {})` without `caps2`.

## Overlays (set on a shot)

| Field | Shows |
|---|---|
| `bubble: { icon, x, y, tail: 'bl' }` | Thought cloud. Icons: `trophy` `heart` `cake` `potato` `burger` `phone` `question` `lightbulb` |
| `phone: { name, msgs: [['in', 'hi'], ['out', 'hey']] }` | Chat screen, messages one by one |
| `day: { text: 'NIGHT 2', icon: 'question' }` | Day label |
| `counter: { label: 'DAYS', from: 0, to: 381, dur: 1.2 }` | A number that counts up |
| `rules: { title, items: ['NO TALKING', { t: 'NO HATE', hot: true }] }` | Rule card; `hot` is red |
| `app: { kind: 'post' or 'booking', ... }` | App screen with likes or a button |
| `poll: { title, a, b, cta, follow }` | A or B end card |
| `sub: 'text'` | Italic line under the caption |

One overlay per shot, two or three per short.

## Safe areas (1080 x 1920)

- Keep important things out of the **bottom 450 px** and off the **right edge** (the last 110 px, more in the lower half): the app's buttons and text sit there.
- Captions: 1330 to about 1500 px. Faces above 1250 px.
- Watermark: left 30, top 150, 34 px, white at 42%. Small, faint, on every short, never bigger.
