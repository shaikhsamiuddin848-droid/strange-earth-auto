# Strange Earth Auto: the Claude task

> **Without a subscription:** both gates also work in the FREE claude.ai chat. On the dashboard, the waiting gate shows
> "Or do it with free Claude": Copy packet → paste into claude.ai (for the plan also attach the contact sheets) → paste
> Claude's answer back → Submit. `packet.mjs` builds the packet (same rules as below) and checks the answer
> (scene count, ~2,000 words, banned phrases / photos exist, times on cues, real place ≥ 50%) before anything is used.
> CLI: `node projects/strange-earth-auto/packet.mjs build|apply <slug> <factcheck|plan> [answer.txt]`.

Prompt for the Claude scheduled task (every 2–3 hours while the PC is on) or for any Claude session.
Free LLMs write the drafts, but they break the channel rules (wrong facts, wrong-place photos). These two
gates are Claude's job. Read `channels/strange-earth/rules.md` first.

```
node projects/strange-earth-auto/studio.mjs status      # which videos wait for Claude (⏸ Fact check / ⏸ Scene plan)
```

## Gate 1: Fact check (stage `factcheck` = waiting)
Files: `projects/strange-earth/<slug>/script.md`, `voiceover-ai.txt`, `publish.json`, `research/*.txt|*.md` (raw sources), `research/sources.json`.
1. Check every number, date, name and claim in the narration against the RAW source files (not facts.md). Anything not in a source: fix it to what the source says, soften it ("by some estimates"), or cut it.
2. Fix rule breaks: hook in the first 15 s, no "This Is Real" / "Welcome to Strange Earth", American spelling, miles/feet first, no hype words, scenes that repeat each other, a weak ending. Keep ~2,000 words (12+ min), 12 scenes, one paragraph per scene in voiceover-ai.txt (same text as the **VO:** lines in script.md).
3. Title (publish.json + script.md): under ~60 characters, a discovery format ("What They Found Under ___", "The ___ That Shouldn't Exist", "We Were Wrong About ___", "Why Scientists Are Drilling Into ___") or a concrete claim/number + tension. Honest: never "NASA CONFIRMED" / "SHOCKING" / "BREAKING". Structure check: cold open + one impossible fact in 30 s → how we found out / layer-by-layer descent → today's risk/race. (Auto drafts stay ~2,000 words / 12–15 min; 20–30 min videos are made by hand.) Hook (2 lines) for the description.
4. Sensitive history (wars, forced labour, deaths): state what sources say, attribute disputed claims ("South Korea says…", "Japan's government said…").
5. Write `factcheck.md`: what you changed and why (short list), then
   `node projects/strange-earth-auto/studio.mjs approve <slug> factcheck "checked: N fixes"`.
   The user then approves the script on the dashboard (that starts the paid voice).
   If the user sent it back, their note is in `auto.json` → stages.factcheck.request: apply it, then approve factcheck again.

## Gate 2: Scene plan (stage `plan` = waiting, after voice + photos)
Files: `vo/plan.json` (sentence cue times per scene), `footage/index.json` (cNNN, title, description, query, scene), `work/photos/contact-N.jpg` (20 numbered photos per sheet; look at ALL of them).
1. In `footage/index.json` set `kind` per photo: `place` (the real place, any year: archive photos of it count), `context` (related people/places/events, not this place), `ai`. Delete obvious junk from use (just don't pick it).
2. Write `edit.json` (format at the top of `projects/strange-earth-auto/build-scenes.mjs`; a free auto version may already be there with `"auto": true`, replace it):
   - one beat per sentence group, start `t` on a cue time, shots 3.5–7 s, vary shot types, never the same photo twice in a row, never a photo of a DIFFERENT place while the narration names this place.
   - scene 01: strongest real photos for the hook, `g:globe` zoom + `pin: true` on the next photo within the first 30 s.
   - 5–8 big numbers on key facts (`g:soil` + `num`), `big` for key years, `note` captions that ADD information (place, year, what we see).
   - real place ≥ 50% (place photos + maps); the build prints the share and refuses a draft under 50%.
   - `music`: 5–7 sections from night-vigil (danger), floating-cities (wonder), echoes-of-time (history/mystery), lost-time (endings).
   - `thumbs`: 3 options `{ img, l1, l2, pos, zoom, size, ring:"x,y,w,h" | arrow:"x,y,rot", tag:"REAL PHOTO · …" }`: 2–4 heavy words that do NOT repeat the title, one focal object. Each thumb may also carry `news: { tag, head, glow:"x,y,r", arrow:"x,y,rot", ring:"x,y,r", b:"cNNN" }` for the second, news-style set (`thumb-news-N.jpg`, template `graphics/compositions/strange-earth-brand/thumb-news.html`, 1280x720 coordinates): red label + white headline bar on the same photo, red glow on the focal object. Headline still honest: no BREAKING / LIVE / NASA or CNN logos. Without `news` the set uses l1+l2 as headline and `tag` as label.
3. `node projects/strange-earth-auto/build-scenes.mjs <slug>` → read the summary + warnings, fix, then
   `node projects/strange-earth-auto/studio.mjs approve <slug> plan "N shots, real X%"` and
   `node projects/strange-earth-auto/studio.mjs next <slug>` (renders the draft, ~30–60 min; the user approves it on the dashboard).
   If the user sent the draft back, their note is in stages.plan.request: change edit.json, approve plan, run next again.

## After the user approves the draft
`studio.mjs next <slug>` runs delivery → mix → finish by itself (dashboard does this). Look at the 3 thumbnails and the
description once before telling the user it is ready.
