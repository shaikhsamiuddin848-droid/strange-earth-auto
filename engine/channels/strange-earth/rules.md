# Strange Earth: channel rules

**LENGTH (user, 2026-12-31, stronger than every other length in this file): each video is UNDER 12 minutes; aim for 9–11 minutes.** One strong story, no filler; a fresh question or reveal every 1–2 minutes.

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
- **Length: aim for 20–30 min (~3,000–4,500 words)**; the hard floor stays 12 min (~2,000 words). Top Earth-discovery channels (New Nature, Astrum Earth, Mr. Science: ~1M+ median views, research in `channels/_research/discovery-niche.md`) run 18–40 min. Only go long when the topic really has the story; never pad.
- **Discovery structure (default for one-place videos):**
  1. **Cold open (0:00–0:30)**: straight onto the real place (globe zoom + pin tag) and ONE "impossible" fact that makes the viewer ask how ("a lake under 2 miles of ice that never froze", "a hole so deep the rock flowed like plastic"). End on the question the video answers. No "Welcome to Strange Earth".
  2. **The story of how we found out**: the history/expedition thread in order, with real people and dates (e.g. HMS Challenger 1875 → Trieste 1960 → Cameron 2012) — **or a layer-by-layer descent** (surface → 1 mile → the bottom), each layer a new strange fact and a new danger.
  3. **Today's risk / race**: what is happening there now — who is drilling, mining, racing, what could go wrong, what the newest evidence says. End with one last strange thought, not a subscribe request.
- Other format options still fine: **One place, deep** (mystery → people it affected → theories → answer → what next) and **Compilation** "N places where …" (5–7 places, each with its own pin tag) — good for pretty-place topics that would be thin alone.
- Keep the danger / human-story angle in every video: someone died, nearly died, risked everything, or lives there now.
- Every claim true and sourced; list sources in the description. Say "scientists think" where it's not settled. A discovery must be a real published finding, never "NASA confirmed" hype.
- Narration: ai33 ElevenLabs **Adam** voice (profile.json; since video #2), calm documentary tone, second person sometimes ("If you stood here…"). Fallback edge-tts `en-GB-RyanNeural` -4%.

## Titles
- A concrete claim, number or contradiction + tension. Under ~60 characters.
- **Discovery formats that win (use when they fit, rotate them):**
  - "What They Found Under ___" / "What They Found at the Bottom of ___"
  - "The ___ That Shouldn't Exist"
  - "We Were Wrong About ___"
  - "Why Scientists Are Drilling Into ___"
  - plus the existing claim/number style ("This Lake Killed 1,746 People in One Night").
- **Honest-title rule:** the title and thumbnail must be true to what the video shows. Never "NASA CONFIRMED", "SHOCKING", "BREAKING", "UNREAL", "WATCH NOW", ALL-CAPS hype, fake news bars, fake LIVE tags or other organisations' logos (NASA, CNN…). Channels doing that sit at 1–3K views; the honest-curiosity ones get millions.
- Never "This Is Real", "Mystery No One Agrees", or the place name dumped at the end.
- Good: "Scientists Threw Dye Into This Waterfall. Nothing Came Out." · "This Lake Killed 1,746 People in One Night" · "A Cave So Big It Makes Its Own Clouds" · "The Lakes Under Antarctica That Shouldn't Exist".

## Thumbnails
- Keep the gold STRANGE EARTH badge top-right.
- 2–4 heavy words in yellow/white that add to the title, never repeat it ("WHERE DOES IT GO?" is OK, "THE CHOCOLATE HILLS" is not).
- One focal object, big. Prefer a real photo pushed in colour + red circle/arrow; AI scene allowed only if it shows something that really exists there.
- Premium look: one big cinematic visual of the real place (or a true cut-away of it). No fake news bars, LIVE tags or other organisations' logos.
- Make 3 options per video; the user picks (YouTube Test & Compare).

## Publishing
- Description: 2-line hook, chapters, sources, photo/footage credits (`projects/strange-earth/<video>/footage/credits.json`), music credit, footer from profile.json.
- 1–2 videos a week, better ones, instead of one a day.
