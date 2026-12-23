# Checks

Nothing is finished until someone has looked at the pictures and listened to the sound. The tools only catch some mistakes.

## 1. Script (before the voice)

`python check_scripts.py` stops on a shot list that differs from the script, a banned name, or a mood line that matches no sentence. It warns about length over 45 s, slow cutting, a title over 100 characters, and a hashtag line that isn't 10 lowercase tags.

By eye:
- [ ] The rule can be seen in shot 1 or 2
- [ ] The save works only because of the rule
- [ ] First person throughout, the hero named by about 20%
- [ ] Nothing taken from another creator, show or brand

## 2. Voice

- [ ] Whisper match above 90% (the script stops otherwise)
- [ ] Listened from start to end: no wrong word, no clipped ending, moods audible
- [ ] `prep` reports at most 45 s

## 3. Camera: `node render.mjs NN check`

Samples every shot at five moments. It must say **0 problems**. For each "view crossed by" warning, render that shot and look: it is a defect unless the thing in front is there on purpose.

It cannot see a missing actor, a cropped face, an empty picture, a dark face or a picture that doesn't match the words.

## 4. Contact sheet: `node render.mjs NN sheet`

Look at `out/sNN/contact.jpg` as a viewer with the sound off.
- [ ] You can follow the story from the pictures alone
- [ ] No two neighbours have the same size and angle
- [ ] Every main character can be told apart
- [ ] Colours change with the mood of the story

## 5. Shot frames: `node render.mjs NN shots "4,9,12"`

Renders 10%, 50% and 90% of each listed shot. Do all of them at least once, about 9 shots per call. The middle of a shot can be fine while its start or end is broken.

## 6. Final file: `node render.mjs NN frames`

One frame per second of the finished MP4, in `out/sNN/frames.jpg`. Look at every frame. It **fails** if any shows:

- [ ] a blank wall or ceiling, or the camera inside a person, building or vehicle
- [ ] a head, body, sign, flag or roof in front of the subject
- [ ] a face or subject cut by the edge, unless it is a deliberate close-up
- [ ] a close-up or top-down view you can't read
- [ ] a line about the rule without the rule in the picture
- [ ] a picture that doesn't match its line
- [ ] a caption over a face, or a wrong or missing word
- [ ] glow haze on white surfaces, or a glowing blob near the lens
- [ ] a missing watermark

Then the file itself:

```bash
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate:format=duration,size -of default=nw=1 out/s01/01.mp4
ffmpeg -hide_banner -i out/s01/01.mp4 -af ebur128 -f null -
```

- [ ] 1080 x 1920, 60 fps, H.264 with AAC sound, at most 45 s
- [ ] Integrated loudness about -14 to -16 LUFS
- [ ] Watched once with sound: cuts land on words, the voice is clear over the music, the silence hits

## Fixing

1. Fix `sNN.js`, render only that shot with `shots`, look again.
2. When all shots pass, run `video` once.
3. A defect in the final file: fix it, re-check the shot, render again, and repeat step 6. Keep the older file under another name until the new one passes.
4. A shot that fails twice needs a simpler idea: fewer people, a closer camera, one clear action.

Report honestly. List weak shots by number, and say which checks were not run.

## Common defects

| Symptom | Cause | Fix |
|---|---|---|
| `shot list has 150 words, voice has 152` | The note changed after the voice was made | Run `voice.py` again, or restore the words |
| `no staging for shot 7` | `S[7]` is missing | Add it |
| `the scene did not load` | An error in `sNN.js` | The line under it names the mistake and the line number |
| Someone from another shot is in the frame | A mesh made without `dyn` | Register it with `dyn` |
| An actor has the wrong size in one shot | `scale` was changed in an earlier shot | Set it in every shot that uses the actor |
| Stripes flicker on hair or a floor | Two faces at the same depth | Offset one by 0.02 |
| A frame differs between `shots` and `video` | Something depends on the previous frame | Make it a function of `t` or `s` only |
| Night shots are muddy | No fill light | `fillAt` 1.0 to 1.3 |
| The final file has no sound or won't build | `mix.wav` is missing | Run `music.py NN` first |
| The computer crawls during a render | Two renders at once | One `video` at a time |
