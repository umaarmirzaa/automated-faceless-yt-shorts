# Publishing

Uploading puts something in public under the user's name. **Prepare everything, show it, and wait for a clear yes.** One yes covers one video.

## 1. Before the upload

- [ ] The final file passed every check in [checks.md](checks.md)
- [ ] It has not been uploaded before (look in the upload log)
- [ ] The rights to the music and every sound are clear
- [ ] The audience question below is answered for this video

Show the user in one message: file, title, description, hashtags, tags, category, language, audience verdict with the reasons, and visibility (public, unlisted or private).

## 2. Title

The rule itself, as the narrator says it, in Title Case, followed by three hashtags. Under 100 characters in total.

> In This Town, Fear Makes You Shrink #roblox #robloxstory #shorts

- Say the rule, or the wrong done to "me". No "you won't believe", no "craziest ever".
- Shorter is better: the feed cuts long titles.
- Swap the third hashtag for the story's topic when that is stronger.

## 3. Description

```
🫣 In this Roblox-style town, fear makes you SHRINK.      <- hook: the rule, one emoji, one CAPS word
I'm Sol, and I'm scared of everything.                    <- my problem
Then my little sister slipped through the floor 💔         <- what went wrong

What makes YOU feel small? 👇                              <- one question people want to answer

#roblox #robloxvideo #robloxedit #short #shorts #animestory #emotionalanime #fear #sister #heartwarming
```

Write it into the note's `desc` block and upload exactly that text. Don't use unrelated trends or games, don't push anyone to buy, and don't make anything mean or unsafe look cool.

This footage is Roblox-*style*, built in code. It is not recorded in Roblox and has no link to Roblox Corporation. Say "Roblox-style" wherever someone could take it for the real thing, and let the user decide whether to use the Roblox hashtags.

## 4. Hashtags

Exactly **10**, all lowercase, on the last line:

1. Five fixed ones for a block-character story: `#roblox #robloxvideo #robloxedit #short #shorts`. For space, science, paper or any other kind, keep only `#short #shorts` and add three more about the topic
2. Five about **this** video, strongest first. Pick from:

| Kind of story | Options |
|---|---|
| Any story | `#robloxstory #robloxanimation #animatedstory #storytime #plottwist #underdog #inthistown #whatif` |
| Emotional or anime-style | `#animestory #emotionalanime #sadanime #animereel #heartwarming` |
| Eerie | `#horror #scary` |
| Topic | `#sister #fear #winter #football #teamwork`, a word from the story |

Use the name of a game, sport, show or star only when the video is really about it. YouTube treats misleading hashtags as spam, and ignores all of them on a video with more than 60.

`tags` field (without #) for a block-character story: roblox, roblox video, roblox edit, roblox story, roblox animation, shorts, animated story, plus the channel name and one or two topic words. For other kinds, leave out the Roblox ones.

## 5. Made for kids: decide for every video

Read YouTube's own pages first, because the rules change: [Is your content made for kids?](https://support.google.com/youtube/answer/9528076) and [Set your audience](https://support.google.com/youtube/answer/9527654).

Answer yes or no for this video:
1. Is the subject aimed at children?
2. Does the title, description, tags or channel name point to children?
3. Are there child characters?
4. Are there cartoon characters or toys that appeal to children?
5. Is the language simple enough for children to follow?
6. Does it show children's activities, songs or games?
7. Is it a story or a poem for children?
8. Is there other evidence, such as analytics or comments?
9. Is it promoted to children?

Things to know:
- A video for children **and** adults counts as made for kids. "Not made for kids" means it is aimed at a general audience of teens or adults.
- Block characters, child heroes and short fables point towards made for kids. Say so plainly when they apply.
- Made for kids switches off comments, personalised ads, notifications and some other features. That is a cost, not a reason to choose the other answer.
- A wrong answer can be overridden and locked by YouTube, and can bring legal trouble under children's privacy law (COPPA in the US).

Give the user the nine answers and your honest reading. The account owner makes and owns the decision.

## 6. Settings

Category **Film & Animation** (`1`), language `en`, standard licence, embedding on.

## 7. Uploading

By hand in YouTube Studio always works. With an automation connector (Zapier, Make, n8n or your own script using the YouTube API):

1. Copy the MP4 into a **private** cloud folder the connector can read. Name it like the title, without hashtags.
2. Wait until the cloud copy has the **same size in bytes** as the local file. A half-synced file uploads as a broken video.
3. Have the connector find the file by its exact name and pass its private file reference to the upload step. Don't make the file public and don't use public file hosts.
4. Replacing a file? Use a new name, since connectors can hand over the cached old one.
5. Upload with the approved title, description, tags, category, language, audience setting and visibility.
6. If the upload times out, **look at the channel before trying again**, or it may go up twice.

Accounts are connected in the connector's own sign-in page. Never put a password, key, token, folder ID or channel ID into a prompt, a script note or this repository.

## 8. After the upload

- [ ] Read the video back and compare visibility, audience setting, title and description with what was approved
- [ ] Open the link and watch the first seconds
- [ ] Look in Studio for a copyright claim
- [ ] Add a line to the upload log: date, number, title, link, settings, weak spots
- [ ] Mark the note as uploaded

## 9. Other platforms

Same MP4. Drop `#short #shorts` from the text and add `#fyp #robloxtiktok` for TikTok, or `#reels #robloxreels` for Instagram. Save the caption in a text file next to the video, so it can be pasted from a phone.

## 10. Learning from results

- Nearly all views come from the Shorts feed, and most arrive in the first two days. Wait about 7 days before judging a video.
- Compare **average percentage viewed** before views. Videos watched to the end get shown more, so work on the first two seconds and the last ten.
- The hour of posting matters far less than the video. Pick one slot, keep it for two weeks, then judge.
- Change one thing at a time (title style, music, story type), and compare medians of several videos, not single hits.
