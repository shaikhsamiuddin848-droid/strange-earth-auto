# Strange Earth: channel rules

The user's own existing channel (@StrangeEarth99, 50 videos before it joined this system on 2026-11-24). Keep its name, badge and topic family; fix what kept views at 1–30 per video.

## What went wrong before (don't repeat)
- **Footage didn't show the real place.** The Devil's Kettle video ran a random dark stock waterfall and a forest stream. The thumbnail promises a spectacular place, the video shows something generic → viewers leave.
- **Videos got shorter** (8–10 min → 4–6 min) while the two best ones were 8+ min.
- **"Pretty place" topics** (pink lake, chocolate hills, salt mirror) got 1–3 views. Danger / human story / insane scale got the views (jungle cave 231, catacombs 127).
- **Titles**: "This Is Real" on half of them, some read like keyword lists ("The Chocolate Hills Hundreds of Matching Hills").
- **Thumbnails**: all one formula, text repeats the title, fantasy AI picture.
- **No chapters, no sources** in descriptions; 50 videos in 2 months (quantity over quality).

## Look (what makes it a Strange Earth video)
- 1920×1080, natural rich colour. Feel: an explorer's field journal — wonder first, then the danger.
- **At least half of every video is the real place**: archive photos (`npm run archive`), NASA/Landsat/Sentinel satellite views, maps, licensed footage of that exact place. Every still gets a slow push/pan.
- AI stills (`npm run kaggle`) only for what no camera can show: under the ground, cut-aways, the past, the "what would happen" moments. Never present an AI image as a photo of the place.
- Never stock footage of a *different* place pretending to be this one. If a generic clip is used (e.g. lava, fog), the narration must be general at that moment.
- First 30 s: globe/map zoom down to the place + a **location pin tag** (name, country, coordinates, Bebas Neue + DM Mono, sulphur yellow on dark soil).
- **Big numbers** on 5–8 key facts (sulphur yellow Bebas count-up + parchment unit).
- **Cut-away diagrams** when the mystery is about how it works (where the water goes, why the lake explodes): simple field-journal style drawings on parchment.
- Cut every 4–6 s; vary shot types (map, photo, satellite, diagram, number, AI cut-away) — no two alike in a row.
- Look must stay distinct from Decoded Planet (dark news cards), Last Light (cold teal film), Mega Machines (warm gold), Impact Desk (paper case file). See `channels/STYLES.md`.

## Script
- 12–15 min, ~2,000 words. Format options:
  1. **One place, deep**: the mystery → the people it affected → the theories → the answer (or why there still isn't one) → what happens next.
  2. **Compilation** "N places where …" (5–7 places, each 2 min with its own pin tag) — good for pretty-place topics that would be thin alone.
- Hook in the first 15 s with the strangest concrete fact + a question. No "Welcome to Strange Earth" before the hook.
- Every claim true and sourced; list sources in the description. Say "scientists think" where it's not settled.
- Narration: calm British documentary voice (`en-GB-RyanNeural`, -4%), second person sometimes ("If you stood here…").

## Titles
- A concrete claim, number or contradiction + tension. Under ~60 characters.
- Never "This Is Real", "Mystery No One Agrees", or the place name dumped at the end.
- Good: "Scientists Threw Dye Into This Waterfall. Nothing Came Out." · "This Lake Killed 1,746 People in One Night" · "A Cave So Big It Makes Its Own Clouds".

## Thumbnails
- Keep the gold STRANGE EARTH badge top-right.
- 2–4 heavy words in yellow/white that add to the title, never repeat it ("WHERE DOES IT GO?" is OK, "THE CHOCOLATE HILLS" is not).
- One focal object, big. Prefer a real photo pushed in colour + red circle/arrow; AI scene allowed only if it shows something that really exists there.
- Make 3 options per video; the user picks (YouTube Test & Compare).

## Publishing
- Description: 2-line hook, chapters, sources, photo/footage credits (`projects/strange-earth/<video>/footage/credits.json`), music credit, footer from profile.json.
- 1–2 videos a week, better ones, instead of one a day.
