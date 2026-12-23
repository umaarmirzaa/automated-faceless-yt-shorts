# Other kinds of videos

## Contents
- What fits · Start from an empty world · What makes it look finished · Light rigs · Recipes by kind · Sample scenes

The pipeline does not care what is on screen. Script, voice, word-synced captions, camera, checks, music, render and upload stay the same. Only the world changes: block-character stories use the ready-made town, everything else starts empty and brings its own set.

## What fits

| Works well | Does not work |
|---|---|
| Space, science, the inside of the body, how things work | Real people's faces, lifelike humans, animals with fur up close |
| History and miniature worlds | Live footage, or anything that has to be a recording |
| Size comparisons and numbers drawn to true scale | Real products or logos without permission |
| Product shots, glass, metal, liquids | |
| Paper cut-out, flat and toy-like 2D worlds | |
| Loops, neon, abstract shapes, satisfying motion | |

If the idea needs something from the right column, say so and suggest the nearest thing that works.

## Start from an empty world

```js
import { K, M, GM, grp, studioEnv, finish } from './anime.js';
const { THREE, scene, lerp, clamp, ease } = K;

K.clearWorld();                                   // first: the town, its rooms and its lamps are gone
studioEnv({ room: '#20242c' });                   // only for glass, metal, water or gloss: something to reflect
K.LOOKS.mine = { top: '#0b1024', mid: '#1c2a52', bot: '#4a5f96', fog: '#1c2a52',   // sky from top to horizon, and the haze
                 hs: '#8fa6d8', hg: '#20242c', hemi: 0.6,                            // soft light from above and from below
                 sunC: '#fff0d8', sun: 2.5, exp: 1.1, glow: 0 };                     // the main light and the exposure
K.SUN.set(-0.6, 0.7, 0.5).normalize();            // where the main light comes from: +z is the camera side

const S = [];
S[1] = {
  stage: (s, u, t) => { /* move things: a pure function of time */ },
  cam:   (s, u, t) => K.cam(u, [0, 4, 16], [0, 3.6, 14], [0, 2, 0], [0, 2, 0], 38, undefined, t),
};
finish(S, { look: () => 'mine', fillAt: () => 0, hl: { word: '#ffd53a' } });
```

- The script note, the numbers and the commands are the same as for a story. Give one row to each shot.
- **Look before you voice.** Without `words.json` the renderer guesses the timings from the script, so `check`, `sheet`, `shots` and `still` work straight away. `video` needs the real voice and mix.
- `scene.background` can be a colour or a texture instead of the sky gradient. The haze starts at 160 units; set `scene.fog.near` and `scene.fog.far` for a smaller world.
- `SCALE=2 node render.mjs NN still 1.5` gives a 2160 x 3840 picture for judging detail, or for a thumbnail.

## What makes it look finished

1. **Work at the kit's size.** Make the main subject 4 to 12 units tall, near the origin. The camera sway, the blur and the shadows are tuned for that. Everything with z under 300 casts shadows; switch it off per object after `finish()`.
2. **One subject, read in a second.** It fills a third to a half of the picture, above the caption (y under 1250 px of 1920).
3. **Three layers.** Something close and soft, the subject, something far and hazy. An empty background looks unfinished even when the subject is good.
4. **Round things need to be round.** The small helpers `sph` and `cyl` have few sides. For anything big use `new THREE.SphereGeometry(r, 96, 64)`, `LatheGeometry(points, 128)`, or `ExtrudeGeometry` with a bevel. Real objects have no perfectly sharp edges: use `rbx`.
5. **Surfaces need variation.** Draw a texture with `K.ctex(2048, 2048, (g, w, h) => {...})`: grain, bands, scratches, stains, small colour shifts. Use the same drawing as `bumpMap` or `roughnessMap`. Large plain colours look like plastic.
6. **Many small things beat one big one.** Use `THREE.InstancedMesh` with `hsh(i, k)` for position, turn, size and colour. A thousand cells, bricks or stars cost almost nothing.
7. **Two or three colours.** One main, one opposite, one small bright accent for what matters.
8. **Only light sources glow.** Everything lit stays under the glow threshold (2.4). White or chrome that flares needs a lower light, not less glow.
9. **It moves the whole time.** Something in the scene and the camera. Work the motion out from `t`: angle = speed x t, falling = start time + distance. For a chain reaction, give each piece a start time.
10. **True means true.** Sizes, distances, counts and dates come from a source you checked, and the scene is built to that scale. Say "may have" where historians do.

## Light rigs

| Rig | Main light | Second light | Background | For |
|---|---|---|---|---|
| Studio | Large, soft, front left, `studioEnv` | Bright rim from behind right | A light patch behind the subject | Products, glass, metal |
| Night and space | One hard light from the side, no `hemi` | Faint blue fill | Near black, never pure black | Planets, ships, streets |
| Golden hour | Low and warm, from behind or the side | Cool sky from above | Haze in the sun's colour | History, landscapes |
| Soft inside | Bright `hemi`, weak sun | Coloured point light deep in the scene | Fog in the same colour, close | Body, underwater, dreams |
| Paper | Sun high at the front left, clear shadows | Bright `hemi` | Paler layers further back | Cut-out, flat 2D |

Glass shows what is behind it. In front of something dark it turns black, so put a light gradient or a glowing card behind the bottle, and let the dark edges draw its outline.

## Recipes by kind

| Kind | Build | Camera | Trap |
|---|---|---|---|
| Space | Sphere with a banded or cratered texture, ring from a flat `RingGeometry` with a striped texture, stars as `Points` | Long lens 20 to 30, very slow drift | Stars in front of the planet, stars too big or evenly spread |
| Body and cells | Tube from `TubeGeometry` seen from inside, instanced cells from `LatheGeometry`, close fog | Inside the tube, moving with the flow | Everything the same red: vary size, tilt and shade |
| History | Terrain, low sun, people as simple small figures, one clear action | Low and wide, 35 to 45 | Modern details, claims nobody can prove |
| Paper | Shapes from `THREE.Shape` with `ExtrudeGeometry` 0.05 to 0.15 deep, layers 0.6 to 1.5 apart, paper grain | Straight on, small sideways move so the layers slide | Blur on: set `post: { dof: false }` or a very small aperture |
| Product | Lathe or rounded box, `MeshPhysicalMaterial`, wet or polished ground | Long lens 24 to 32, slow orbit | Flat grey light, no reflection, nothing behind the glass |
| Size comparison | True heights at one scale, one label each, a person or a tree for scale | Far away with a long lens so nothing is distorted | Wide lens near one object makes it look bigger |
| Neon and rain | Dark street, signs with `GM`, a mirrored copy of the bright parts under a dark see-through floor | Low, near the ground | Every sign equally bright: pick one hero sign |
| Satisfying motion | Hundreds of equal pieces, each with its own start time along a path | High three-quarter view, following the front of the wave | Pieces passing through each other |

## Sample scenes

Each one is a single opening shot made from the prompt next to it. Read the scene that is closest to what the user wants, then write your own.

| Scene | Prompt |
|---|---|
| `s02.js` | "Make a space short about what the night sky would look like if Saturn were as close as the Moon." |
| `s03.js` | "Make a science short about what your blood cells do when you cut your finger." |
| `s04.js` | "Make a paper cut-out bedtime story about a fox who borrows the moon." |
| `s08.js` | "Make a rainy neon street loop for my lo-fi music channel." |

More requests that fit this engine, with a recipe above but no sample scene: "How did the ancient Egyptians move giant stones?", "A ten-second ad for a perfume, with room for my logo", "The Great Pyramid next to the tallest building in the world", "A giant rainbow domino spiral falling".
