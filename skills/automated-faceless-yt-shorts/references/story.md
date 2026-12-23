# Story, script and shot list

## Contents
- The format · The skeleton · Tests for an idea · Hooks · Tone · Writing the lines · Originality
- Prompts to use at each stage
- The script note (exact file format) · Writing the shot list · Length table

## The format

A town or world has **one strange rule**. A narrator who is the worst at that rule tells the story as "I". The thing everyone mocks turns out to be the only thing that saves them.

## The skeleton (max 45 s, about 150 to 162 words)

| Point | Beat | Its job |
|---|---|---|
| 0% | **The rule** | First sentence: "In this town, ..." or "In this world, ...". The viewer must *see* the rule while hearing it. |
| 10% | **Cost or proof** | One concrete example of the rule biting someone. |
| 20% | **The hero** | "I'm Sol, and ...". The person worst at the rule. Show the mockery or loneliness. |
| 35% | **One line** | A single quoted line that sets up the payoff. |
| 55% | **The normal way fails** | Adults, or the people good at the rule, try the obvious fix and fail on screen. |
| 80% | **The flaw saves everyone** | The mocked thing is the only thing that works. |
| 90 to 100% | **Mirror ending** | One sentence that turns the opening around. |

The worked example, beat by beat:

> *In this town, when you're scared, you shrink.* (rule) *Brave people stay tall.* (proof) *I'm Sol, and I'm scared of everything.* (hero) *Dad kept saying, just be brave.* (line) *Dad couldn't fit his hand in. He was too brave.* (normal way fails) *So I shrank. Until I fit.* (flaw saves) *I thought being scared made me useless. That night, it made me the only one who fit.* (mirror)

## Tests for an idea

Reject or rework the idea if any answer is no.

1. **Visible?** Can the rule be seen on a body or in the room with the sound off? Shrinking, freezing, turning to stone, glowing, a growing shadow, ink on a wrist: yes. "People feel guilty": no.
2. **From the rule's own logic?** Would the save fail without the rule? If ordinary bravery would work just as well, the idea is too weak.
3. **One sentence?** Can the rule be said in under 12 words?
4. **Personal cost?** Does the hero lose something that matters: a sister, a friend, a home, a place at the table?
5. **Someone's effort turns it?** A choice or an act, not luck.
6. **New?** Check it against your earlier shorts and the originality list below.

What tends to hold viewers to the end: a visible change to a body, days being counted ("Day 1", "Night 2"), one short punch line, and an emotional last ten seconds.

## Hooks

1. **The rule hook:** "In this town, ..." with the rule happening on screen in the first second.
2. **The family hook:** the forgotten sibling, the adopted child, the parent who left, always as "I".
3. **The underdog hook:** they laughed at the one thing that later saves them.
4. **The challenge hook:** ranks, tests, tournaments, a number over every head.

No intro, no greeting, no "wait until the end". The first word starts within the first frames.

## Tone and mix

- About 2 emotional shorts in every 5; the rest are fun, action or eerie. In an emotional short the save is a moment of the heart, not a rescue.
- Light touch: one running gag at most, escalation, a turn near the middle, one sincere moment, an ending that calls back to the start.
- Vary the settings: school, home, street, stadium, hospital, forest, sea, winter town.
- Anime influence means **theme and feeling** only: loneliness, rivalry, sacrifice, a promise. Never a plot, name, power or line from a show.

## Writing the lines

- Short sentences, 3 to 12 words. One idea each. Read it aloud.
- First person all the way. The narrator is the hero, or watched it happen ("My little sister...").
- Concrete nouns: "shorter than a chair" beats "very small".
- Put the strongest word last in the sentence; the cut and the caption land on it.
- Three-beat lists work well and give three quick pictures: "Dogs. Thunder. The dark."
- One or two very short lines at the turn: "Until I fit."
- Dialogue goes in as speech without stage directions: "I'm scared too, I said."
- Write numbers the way they should be spoken, and avoid words the voice says badly (test odd names early).
- No moral lecture. The last line lands the meaning in one sentence.

## Originality

- Never reuse another creator's rule, line, character, hero name, voice or sound.
- Keep a list of rules and names you have used or seen elsewhere. Put the names in `BANNED` in `check_scripts.py`.
- Give a borrowed theme a new rule, a new cost and a new save. If a fan could name the source, change it.
- No real logos, club badges, brands or real people's likenesses. Draw invented ones.

## Prompts to use at each stage

Fill in the brackets. Use them on yourself or give them to a writing model.

**Ideas**
```
Give me 10 ideas for a 45-second first-person fable set in a town with ONE strange rule.
For each: the rule in under 12 words, starting "In this town,"; how the rule looks on a body or in a room with the
sound off; the narrator who is worst at it; the crisis; why the normal fix fails BECAUSE of the rule; how the
narrator's flaw is the only thing that works; the mirror last line.
Mix: 4 emotional, 6 fun or action. Settings must all differ. Do not use these rules or names: [LIST].
Reject any idea where ordinary bravery would solve it.
```

**Script**
```
Write the narration for this idea: [IDEA].
First person, present as a memory, 150 to 162 words, sentences of 3 to 12 words.
Beats: rule at 0%, proof at 10%, "I'm [NAME]" at 20%, one quoted line at 35%, normal way fails at 55%,
flaw saves everyone at 80%, one mirror sentence at the end.
Every sentence must be something a camera can show. No intro, no moral lecture, no call to action.
```

**Tighten**
```
Cut this script to [N] words by removing whole sentences, never by speeding up the voice.
Keep the rule, the hero's name, the failed fix, the save and the last line. Then list every sentence that
cannot be drawn as a picture and rewrite it so it can.
```

**Story logic check**
```
Attack this story. 1) Does the save work only because of the rule? 2) Does anything on screen break the rule?
3) Why did nobody do this before? 4) What does the narrator lose if it fails? 5) Which line is weakest?
Answer each in one sentence, then give the smallest fix.
```

**Shot list**
```
Split this script into 20 to 36 shots. Each row takes the next words of the script, in order, with no word
added, dropped or changed. For each row give: who is in frame and what they DO, the face, the size
(ecu, face, bust, waist, full, wide, vast), the camera move, and the prop or effect that shows the rule.
Never use the same size and direction twice in a row. At least 8 face close-ups, 2 tilted shots, 1 low angle.
The rule must be visible in shot 1 or 2.
```

**Description**
```
Write a YouTube Shorts description. Line 1: "In this Roblox-style town, [rule]" with one emoji and one CAPS word.
Lines 2 and 3: my problem, then what went wrong, first person, short. Line 4: one question for the comments.
Last line: exactly 10 lowercase hashtags. No hype, no unrelated names.
```

## The script note

One file per short: `scripts/NN title.md`, starting with the two-digit number and a space. The tools read the fenced blocks by name, so the names matter.

````markdown
---
hero: Sol
narration: first person
hold: 1.6            (optional: seconds to hold the last picture, default 0.9)
---

# 01 · In This Town, Fear Makes You Shrink

**Title:** In This Town, Fear Makes You Shrink #roblox #robloxstory #shorts
**Description:**
```desc
(the exact text to upload, hashtags on the last line)
```
**Tags:** roblox, roblox story, animated story, ...
**Visual tell:** what the rule looks like
**Story logic check:** why only the flaw can save them

## Script
```text
In this town, when you're scared, you shrink. Brave people stay tall. ...
```

## Delivery
```mood
scared | Dogs.
hush | I looked into that crack
```

## Music
```music
{"boom_shot": 1, "drop_shot": 13, "sfx": [["thud", 10, 0.5]], "bed": "synth"}
```

## Shot list
| # | VO | Shot |
|---|---|---|
| 1 | In this town, when you're scared, you shrink. | A boy yelps at a dog and drops to half size |
````

- The first ```` ```text ```` block is what gets narrated. Never fence the description as `text`.
- The words in the VO column, joined together, must equal the script word for word. `check_scripts.py` and `prep` both stop if they don't.
- The table's row number is the shot number in `sNN.js`, in the music block and in every `render.mjs` command.
- Do not put a `|` inside the VO text.

## Writing the shot list

- A new picture about every 1.5 to 2 s: 20 to 36 rows. A row can be one word if it deserves its own picture.
- Break rows at the word the cut should land on. The cut happens 0.06 s before the row's first word.
- Write what is **seen and done**: "Sol puffs his chest, shrinks again", not "Sol feels brave".
- Rows over about 3 s need something to change inside the shot: a reveal, a face change, a move.
- Mark the pictures that carry the story (the rule, the fail, the save, the ending) and spend the most work there.

## Length

Video seconds = words / 221 x 60 + 0.9, plus the pauses the moods add.

| Words | Seconds |
|---|---|
| 120 | 33 |
| 140 | 39 |
| 152 | 42 |
| 162 | 45 |

Too long? Cut whole shot rows and their words. Never speed the voice up to fit.
