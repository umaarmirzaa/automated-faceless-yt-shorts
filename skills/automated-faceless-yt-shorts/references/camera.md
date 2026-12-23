# Camera

## Contents
- World units and axes · What fits in a frame · Shot sizes · Moves with exact numbers
- Recipes by story moment · Room by room: exact positions · A cutting pattern · Problems and fixes

## World units and axes

- `+y` is up, the ground is `y = 0`. An actor with `ry: 0` faces `+z`, so the camera normally sits at larger `z` than the actor.
- A scale-1 person is about 5.3 units tall: feet 0, hips 2, torso centre 3, **face about 4.6**, top of the head about 5.3. Multiply by `scale`: the face of a 0.8 child is at 3.7.
- Sitting: the hips go to `seatY`, so the face is at about `seatY + 2.6 x scale`.
- The picture is 1080 x 1920. **It is only 0.5625 as wide as it is tall**, which is the cause of most framing mistakes.

## What fits in a frame

Visible height at distance `d` = `2 d tan(fov / 2)`. Visible width = 0.5625 of that.

| fov | Visible height at d = 10 | Visible width at d = 10 |
|---|---|---|
| 26 | 4.6 | 2.6 |
| 34 | 6.1 | 3.4 |
| 44 | 8.1 | 4.5 |
| 50 | 9.3 | 5.2 |
| 60 | 11.5 | 6.5 |

A person with arms down is about 4 units wide. Rule of thumb: allow about 12 units of distance per person side by side at fov 34. For groups, stack people in depth or at different heights instead of in a row.

## Shot sizes: `on(u, [x, z], kind, options)`

`on` works out the distance for you, so use it first. It frames a point on the floor at the right height for each size.

| kind | Visible height | Looks at y | fov | Camera distance | Use for |
|---|---|---|---|---|---|
| `ecu` | 2.5 | 4.62 | 28 | 5 | Eyes, a tear, a decision |
| `face` | 4.3 | 4.3 | 30 | 8 | One expression |
| `bust` | 6.2 | 4.0 | 32 | 11 | Talking, reacting |
| `waist` | 8.4 | 3.7 | 34 | 14 | Two people, hands doing something |
| `full` | 11.5 | 3.1 | 36 | 18 | Whole body, the rule changing it |
| `wide` | 17 | 3.4 | 44 | 21 | A group in a place |
| `vast` | 26 | 4.5 | 50 | 28 | The town, being alone |

Check the distance against the room: a kit room is only 22 to 26 units deep, so `full` and wider belong outdoors or in your own open-fronted set. Asking for more width with `w` pushes the camera back too: 7.4 units wide needs 21 units of distance at the `waist` lens.

Options:

| Option | Meaning | Good values |
|---|---|---|
| `az` | Direction from subject to camera in radians. 0 = front, `Math.PI/2` = from +x | 0.2 to 0.6 for a three-quarter view |
| `az1` | Ends at this angle instead, for an arc | `az` plus or minus 0.3 |
| `el` | Height angle | 0.04 level, 0.3 looking down, -0.05 looking up |
| `push` | End distance as a share of the start | 0.9 gentle, 0.8 strong, 1.1 pull back |
| `s` | The actor's scale | match the avatar |
| `dy` | Exact look height | when the actor sits, lies or is tiny |
| `y` | Floor height | stages, stairs |
| `w` | Minimum visible width in units | 6 to 9 for two people |
| `t` | Video time | always pass it: it drives the handheld sway |

## Moves with exact numbers

All of these come from `K` (kit.js).

| Move | Call | Numbers that work |
|---|---|---|
| Any move | `cam(u, from, to, lookFrom, lookTo, fov, up, t)` | Eased from start to end. Move 0.5 to 2 units in a close shot, 3 to 8 in a wide one |
| Push in on a detail | `closeUp(u, at, dir, d0, d1, fov, t)` | Face: `d0` 5.5, `d1` 4.3, fov 28 to 32. Hand: 4.2 to 3.8, fov 38. Slightly off axis: `dir` `[0.1, 0.03, 1]` |
| Low hero angle | `lowHero(u, at, [dx, dz], dist, fov, t)` | Camera at y 0.7, `dist` 6, fov 68 |
| Slow orbit | `orbit(u, c, r, h, a0, a1, fov, t)` | `r` 9 to 14, 0.3 to 0.6 radians of travel. Angles run from +x towards +z |
| Tilt | `roll(a)` after the camera call, or `roll: 0.12` on the shot | 0.1 to 0.2 radians. For unease and mistakes |
| Whip in | `whip(s, dir)` after the camera call, or `whip: 1` on the shot | Lands in 0.18 s. At most two per short |
| Impact shake | `shake: 0.5` on the shot | The value is the second when the hit happens; it lasts 0.35 s |
| Straight down | `cam(..., fov, K.UPZ, t)` or a `closeUp` with `dir` `[0.05, 1, 0.18]` | Looking into a hole, a map, a bed |
| Tracking walk | `cam(0, [x+1.4, 3.8, z+6.2], same, [x, 4, z], same, 50, undefined, t)` with `x = lerp(x0, x1, u)` | Keep the lead room in front of the walker |

`roll:`, `whip:` and `shake:` as shot fields work in scenes that end with `finish()` from anime.js. In a scene that calls `K.run` directly, call `K.roll()` and `K.whip()` inside `cam`.

## Recipes by story moment

`X, Z` is the actor's floor position. Heights are for a scale-1 person.

| Moment | Setup |
|---|---|
| The rule happens | `on(u, [X, Z], 'full', { az: 0.1, el: 0.06, push: 0.9, w: 8, t })`, with the change inside the shot |
| Meet the hero | `on(u, [X, Z], 'bust', { az: 0.35, push: 0.88, t })` |
| A thought or decision | `K.closeUp(u, [X, 4.6, Z + 0.5], [0.03, 0.02, 1], 5.6, 4.2, 28, t)` |
| Feeling small | Camera near the floor, `K.cam(u, [X+5, 0.9, Z+14], [X+4.8, 1.2, Z+12], [X+4, 3.2, Z], [X+4, 2.8, Z], 42, undefined, t)`, with something huge beside them |
| An adult looming over a child | Camera behind and below the child at y 2.2, looking up to the adult's face at y 3.6, fov 44 |
| Mockery | `waist` on the crowd, `az` 0.5, `roll: 0.12`, then an `ecu` of the hero |
| Discovery | Start on the back of the head, orbit 0.5 radians to the face |
| Someone leaves | Hero in the front third, the other walking away behind; pull back with `push: 1.15` |
| A conversation | Three shots: both in `waist`, then `bust` from each side with `az` 0.5 and -0.5. Stay on the same side of the pair |
| Holding hands | People at `X - 2.35` (with `armLz: 0.35`) and `X + 2.35` (with `armRz: -0.35`). `K.cam(u, [X, 3.8, Z+5.4], [X, 3.6, Z+4.6], [X, 2.7, Z], [X, 2.7, Z], 44, undefined, t)`, then cut to both faces |
| The turn | Hold almost still. Silence in the music. `ecu` or a straight-down shot |
| The save | Start low and close, end wide: `K.cam(u, [X, 3, Z+10], [X, 4.2, Z+14], ...)` |
| The ending | Slow pull back or rise: from `[X, 4.6, Z+8]` to `[X, 12, Z+16]`, looking at the pair |

## Room by room: exact positions

Every line was drawn and passes the camera check. All numbers are distances from the room's centre, so "3, 8.4, 9.6" in the kitchen means `[KT.x + 3, 8.4, KT.z + 9.6]`. People are `x, z`; cameras are `x, y, z`. Use them with `K.cam(u, from, to, look, look, fov, undefined, t)`.

| Place | People | Camera from → to | Looks at | fov |
|---|---|---|---|---|
| Classroom `CR`, from the back | Teacher 0, -8. Pupils in `SEATS3` with `ry: Math.PI`; fill the front seat, or its chair stands empty before the lens | 0.3, 6.2, 11.5 → 0.3, 6, 11.2 | 0.3, 3.6, 2.6 | 66 |
| Classroom, the pupils' faces | `SEATS3[1]` and `SEATS3[2]`: `sit`, `seatY: 1.5`, `ry: Math.PI` | 4, 5.2, -10 → 3.4, 5, -9.4 | 1.6, 3.2, -1 | 58 |
| Kitchen `KT`, two people | -1.9, -2.5 and 1.9, -2.5 | 3, 8.4, 9.6 → 2, 8, 9 | 0, 3.2, -2.5 | 50 |
| Shop `SH`, over the counter | Shopkeeper 1, -5. Customer -1.6, 1 | 6.4, 7.4, 9.8 → 5.8, 7, 9.2 | 0, 3.8, -3 | 48 |
| Living room `LV`, one person | 4, 1 | 9, 5, 8 → 7, 4.9, 6.4 | 4, 4.7, 1 | 44 |
| Living room, by the window | -6, 1 | -2, 4.8, 8 → -3, 4.8, 6 | -6, 4.4, 1 | 44 |
| Living room, the dinner table | -2.6, -3 and 1, -3: `sit`, `seatY: 1.8` | -0.8, 6.6, 9.6 → -0.8, 6.2, 9 | -0.8, 3.7, -2 | 50 |
| Living room, the sofa from a high corner | 1, -9: `sit`, `seatY: 2.2` | 8, 10, 8.5 → 6, 9.4, 7 | 1, 3.4, -8 | 46 |
| Bedroom `BR` | -1.2, 0.5 | -0.9, 3.7, 7.4 → -1.1, 3.6, 6.6 | -1.2, 3.3, 1 | 46 |
| Cafe `CF`, two at a table | -8.4, 1 and -3.6, 1: `sit`, `seatY: 1.95`, `ry` 1.1 and -0.9 | -2.4, 5.8, 8.8 → -2.8, 5.6, 8.5 | -5.9, 3.5, 1 | 64 |
| Cinema `CN`, the audience | -1.1, -5 and 1.1, -5: `sit`, `seatY: 1.85`, `ry: Math.PI` | 2, 4.6, -13 → 1, 4.4, -12.4 | 0, 3.6, -4 | 50 |
| Corridor `HL`, along its length | -1, -1.3 and -1, 1.4, facing +x | 12.5, 4.5, 0 → 11.5, 4.4, 0 | -1, 3.3, 0 | 44 |
| Street `STR`, one person | 1, -1 with `ry: -1.2` | -18, 4.6, 7 → -12, 4.6, 6 | 2, 3.8, -2 → 4, 3.8, -2 | 58 |
| Street, the whole street | On the road, or empty | -34, 3.4, 2 → -26, 3.8, 1 | 2, 8, -2 → 6, 9, -1 | 56 |
| Street, walking with someone | x from -14 to -6 at z 1.4, facing +x | x + 8, 3.8, 6.2 all the way | x, 4, 1.4 | 50 |
| House `HSE`, the front door | 0, 6 | 3, 4.6, 21 → 2, 4.4, 18 | 0, 4.6, 2 | 50 |

- The field `FD` has no walls, so `on` works there at any size. The street has shops on both sides: keep the camera within 8 units of the middle of the road, or look along it with `az` near 1.2 or -1.2. For two people on the field: `on(u, [FD.x + 5.5, FD.z - 6.5], 'full', { az: 0.2, push: 0.9, w: 9, t })`, with the school behind them.
- A face in any room: with the face at height `y`, `K.cam(u, [x+1.1, y+0.6, z+6], [x+0.55, y+0.4, z+4.9], [x, y, z], [x, y, z], 34, undefined, t)`.

## A cutting pattern

Never use the same size and side twice in a row. A pattern that works for eight shots:

`full` rule → `wide` town → `bust` hero → `ecu` eyes → `waist` others laughing (tilted) → low angle → detail of a hand → `face`

Per short: at least 8 faces large enough to read, 2 tilts, 1 low angle, 1 straight-down or detail shot, and at most 2 whips. Every shot moves a little; only the turn may be still.

## Problems and fixes

| What you see | Fix |
|---|---|
| "camera inside a solid" from `check` | Move the camera, not the wall. Kit rooms are small: build an open-fronted set for a wide |
| "view crossed by ..." | Look at that shot at 10/50/90%. Raise the camera, change `az`, or move the extra. Accept it only for a deliberate foreground |
| The actor is out of frame | The frame is narrow. Use `on` with `w`, or step back |
| Only hair in a close-up | Reduce `nod` to about 0.2, put the camera at face height or a little below |
| A big shoulder fills the frame | You are nearer to an extra than to the subject. Hide the extra in that shot |
| A carried person hides the carrier | Put them behind the carrier with legs apart, and shoot from the front quarter |
| The top of a sign or banner is cut | Check its height against the visible height above |
| Snow or sparks stick to the lens | Use `fall`, which hides particles within 4.5 units of the camera |
| Heads under the caption | Keep faces above y 1250 px (see look.md, safe areas) |
