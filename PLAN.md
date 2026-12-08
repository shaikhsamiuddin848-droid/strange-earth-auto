# Strange Earth Auto: plan

Semi-automatic production for @StrangeEarth99. You pick a topic on the dashboard and approve twice (script, draft);
everything else runs by itself or is done by Claude. It uses the same quality pipeline as Lake Kivu / Berkeley Pit /
Death Road (real Wikimedia photos, se.js field-journal look, ai33 Adam, Kevin MacLeod beds, -14 LUFS, chapters + credits,
3 thumbnails), not the old "Faceless Studio" page (one script per click + a Colab slideshow of generic stock: that
format is what kept views at 1–30).

**Target: 1–2 videos a week** (rules.md). The system can do more, but the gates are there on purpose.

## The queue (one video)

| # | Stage | Who | Where (v1) | Time | Output |
|---|---|---|---|---|---|
| 1 | Research | auto | PC (OmniRoute) | 3–5 min | `research/` Wikipedia articles + reference pages (Guardian, UNESCO…), `facts.md` with [S#] tags |
| 2 | Script draft | auto (free LLM) | PC (OmniRoute) | 10–25 min | outline + 12 scenes written one by one → `script.md`, `voiceover-ai.txt`, `publish.json` |
| 3 | **Fact check** | **Claude** | PC (Claude task) | 10 min | every claim checked against the raw sources, title/hook fixed, `factcheck.md` |
| 4 | **Approve script** | **you** | dashboard | 5 min | (Request changes → back to Claude with your note) |
| 5 | Voice | auto | PC or cloud | ~5 min | ai33 Adam → `vo/sNN.mp3/.srt`, `vo/plan.json` (cue times) |
| 6 | Photos | auto | PC (Wikimedia quirks) | 10–15 min | ~170 free-licence photos, `credits.json`, `index.json`, numbered contact sheets |
| 7 | **Scene plan** | **Claude** | PC (Claude task) | 20–30 min | `edit.json`: photo per sentence, kinds (place/context/AI), numbers, pin, music sections, 3 thumbnails |
| 8 | Draft render | auto | PC (cloud later) | ~35 min | scenes + draft mix with voice + frame sheets; refuses to render if real place < 50% |
| 9 | **Approve draft** | **you** | dashboard | 15 min | watch the draft, approve or write which shots to change |
| 10 | Delivery render | auto | PC (cloud = phase 2) | 70–90 min PC | full-quality scenes |
| 11 | Mix | auto | PC or cloud | 3 min | `output/strange-earth/<slug>.mp4` + `.srt`, -14 LUFS, no watermark |
| 12 | Description + thumbnails | auto | PC | 2 min | `.description.txt` (<5,000 chars, chapters, sources, credits) + `thumb-1/2/3.jpg` |

Your work per video: pick topic, 2 approvals, upload + "Mark as uploaded" ≈ 30 minutes.
Wall time: ~1 day if the Claude task runs every 2–3 hours (mostly waiting for the gates).

## Why three places, honestly

**Free LLM alone (what the old page did) breaks the channel.** In the trial the free model wrote "6.3-ha" and
"5,259 souls" style titles, mixed metric first, and would happily invent numbers. It also cannot look at a photo and
say "this is a different island". So:

- **Claude task** (the two Claude gates): fact check against the raw sources, and the photo-per-sentence plan from the
  contact sheets. These are the steps that decide whether a video gets 30 views or 3,000. It runs as a Claude scheduled
  task on this PC (prompt: `CLAUDE-TASK.md`), so it only works while the PC is on and you have a Claude subscription.
- **This PC**: OmniRoute (the free LLM gateway) lives here (localhost:20128), the Wikimedia download tricks are tuned for
  this network (api.wikimedia.org search, en.wikipedia imageinfo, curl, 1280/1920 px thumbs), and Claude runs here. So
  research, script, photos and the plan stay on the PC. Rendering also works here today (draft ~35 min, delivery
  70–90 min), but the PC must not sleep (Death Road's delivery hung 9 h overnight): keep-awake during renders.
- **GitHub Actions (phase 2)**: the only stage that really gains from the cloud is the **delivery render** (+ mix): it
  is long, it doesn't need judgment, and it stops the PC-sleep problem.
  - 6 h job limit, 2 vCPU (private repo) / 4 vCPU (public repo). A whole 13-min delivery on one 2-core runner would take
    an estimated 3–5 h: too close to the limit. **Split by scene into a matrix** (12 jobs in parallel, free plan allows 20
    at once): est. 25–45 min per scene job, ~40–50 min wall time. Template: `cloud/render.yml`.
  - Delivery scenes are ~300 MB each: re-encode to CRF 17 and pass them through a GitHub **Release** (no 500 MB artifact quota).
  - Voice can run there too (ai33 key in the ENV_FILE secret, same as QS Wears), but it's 5 minutes, so no gain.
  - Not tested yet: needs your OK to create the repo (see Phase 2).

## Costs per video

| Item | Per video | Notes |
|---|---|---|
| ai33 credits (Adam) | **~15,000** (Death Road 14,905 · Kawah Ijen 15,718) | the only paid item. 2 videos/week ≈ 120–130k credits a month |
| OmniRoute (Groq/Gemini/OpenRouter free tiers) | 0 | ~30 calls per video (research facts + outline + 12 scenes + retries) |
| Wikimedia Commons / Wikipedia | 0 | free licences only (CC BY / BY-SA / PD); NC/ND skipped automatically |
| Music | 0 | Kevin MacLeod CC BY set in `music/strange-earth/` (credited per track) |
| GitHub Actions (phase 2) | ~550 min if private (12 × ~40 min delivery + mix) | private free tier = 2,000 min/month → ~3 videos/month free. **Public repo = unlimited free** (only code + Wikimedia photos in it; keys stay in secrets) → recommended |
| Kaggle | 0 | not used by default (AI = 0%). If a video needs cut-aways (under the ground, the past): free 30 GPU h/week, ~100 s per still |
| Cloudflare Worker (phase 2 dashboard) | 0 | free plan |
| Claude | your subscription | 2 gates per video (~30–40 min of Claude work) |

## What's built (v1, works on this PC)

```
node projects/strange-earth-auto/studio.mjs serve          # dashboard → http://localhost:8787  (also in .claude/launch.json)
node projects/strange-earth-auto/studio.mjs next <slug>    # run automatic stages until the next gate
node projects/strange-earth-auto/studio.mjs run <stage> <slug>
node projects/strange-earth-auto/studio.mjs approve|reject <slug> <gate> "note"
node projects/strange-earth-auto/studio.mjs status [slug]
node projects/strange-earth-auto/build-scenes.mjs <slug>   # edit.json → scenes, prints real-place % and warnings
```
- `queue.json`: topics (from topics.md), status idea → active → done → uploaded, weekly target 2.
- `projects/strange-earth/<slug>/auto.json`: stage status, results, notes/log (the dashboard reads it).
- `stages/`: research, script, voice, photos, plan (free fallback), draft, delivery, mix (+ music-bed), finish.
- `build-scenes.mjs`: generic version of death-road/scenes.mjs: photos with slow push/pan + credits, globe zoom + pin
  tag, chapters, big numbers, notes, timelines, outro badge; rule gates (real place ≥ 50%, AI ≤ 25%).
- `dashboard/index.html`: queue, pipeline per video, approve / request-changes buttons, script reader, draft player +
  frame sheet, final files + thumbnails, mark-as-uploaded, weekly counter.
- `CLAUDE-TASK.md`: exactly what Claude does at the two gates.

Rules kept in code: no voice before the script is approved; no delivery before the draft is approved; free-licence
photos only, credits on screen and in the description; only photos actually on screen are credited; no watermark;
-14 LUFS; drafts never in `output/` (only the final mix, srt, description, thumbnails).

## Limits / not done yet
- **SE.globe only draws Africa + Eurasia** (it was made for Lake Kivu). Topics in the Americas or Oceania (Yellowstone,
  Mexico City, Kilauea, Dead Sea is fine) need a world outline in se.js or the topic's own map photos. Fix before those topics.
- Per-video custom diagrams (the cut-aways of Kivu/Berkeley/Death Road) are not automatic. Claude can add one when a
  video really needs it; the auto version uses photos, globe, numbers, timelines.
- Compilation topics ("7 places…") need one pin per place; build-scenes supports one pin per video for now.
- Free-LLM script quality varies run to run; the Claude fact check is not optional.

## Online (live since 2026-11-28)

```
 Phone / any browser ──► https://strange-earth-studio.shaikhsebt.workers.dev   (Cloudflare Worker, account shaikhsebt@gmail.com, free)
                         password: DASH_PASSWORD in projects/strange-earth-auto/.env
                         reads state/ from the repo; Approve / Request changes / Start / Mark uploaded → state/inbox.json
 GitHub (public) ──────► github.com/shaikhsamiuddin848-droid/strange-earth-auto
                         state/      small files for the dashboard (auto.json, script, fact check, frame sheet, thumbs, description)
                         engine/     render engine copy (scripts, kits, profile, Kevin MacLeod set)
                         .github/workflows/render.yml  cloud render: one job per scene + mix (-14 LUFS, no watermark)
                         releases se-<slug>: bundle.tgz, draft-preview.mp4 (720p), final <slug>.mp4 + .srt
 This PC ──────────────► node projects/strange-earth-auto/cloud.mjs sync  (every 10 min via Task Scheduler "StrangeEarthSync" → run-sync.cmd)
                         pulls the inbox, applies approvals, runs the next stages (research, script, voice, photos, draft),
                         starts the cloud render after the draft is approved, downloads the final into output/strange-earth/, pushes state
 Claude ───────────────► the two Claude gates (fact check, scene plan) with CLAUDE-TASK.md
```
- Token: fine-grained `strange-earth-auto` (only this repo: Contents, Actions, Workflows read/write; expires 27 Nov 2027) in `.env` as SE_GH_TOKEN and as the Worker secret GH_TOKEN.
- The PC still has to be on for the free LLM (OmniRoute), Wikimedia downloads, voice and the draft; the long final render runs in the cloud.
- Worker code: `worker/worker.js` (+ `dashboard/index.html` bundled). Redeploy: `cd projects/strange-earth-auto/worker` then `..\..\qswears-auto\dashboard\node_modules\.bin\wrangler deploy`.

## PC off: the whole pipeline in the cloud (since 2026-12-06)
`cloud/config.json` `runIn: "cloud"`. Every dashboard action (Start, Approve, Request changes, free-Claude answer, Run next)
makes the Worker save it to `state/inbox.json` AND start `.github/workflows/pipeline.yml` for that video. One run:
restore `release se-<slug>/project.tgz` into `engine/` → write `engine/.env` from secrets → apply that video's actions →
`studio.mjs next` until the next gate → upload the project back to the release + push `state/`. The final render is
`render.yml` (one job per scene), started and awaited by the pipeline run. Free LLM in the cloud = provider APIs called
directly (lib.mjs `askDirect`), web pages via the keyless Jina reader, no web search (research uses the Wikipedia articles'
reference links instead).

**Without a free-LLM key (the default now):** research keeps the raw Wikipedia + reference pages (no fact list), the
"Script draft" stage is skipped, and the dashboard's "Write the script with free Claude" packet has Claude write AND
fact-check the 12–13 scenes from the raw sources in one step (format adds PIN, TAGS and photo searches per scene, which
the photo stage uses). `packet.mjs` checks it (12–13 scenes, 1,900+ words, pin coordinates, banned phrases). Bad
sources? Add `wiki: [...]` titles to the topic in queue.json and send a `redo` action (stage research).

Repo secrets the cloud needs (Settings → Secrets and variables → Actions): `AI33_API_KEY` (voice) and at least one free
LLM key: `GEMINI_API_KEY` (aistudio.google.com) or `GROQ_API_KEY` (console.groq.com), optionally `OPENROUTER_API_KEY`.

What still needs the PC: **nothing for a video** if the two Claude gates are done with the free-Claude packets on the
dashboard. The PC is only needed to (a) change the code / redeploy the Worker, (b) do the Claude gates with Claude Code
instead of free claude.ai, (c) make a video by hand. `run-sync.cmd` in cloud mode only refreshes `engine/`.
Hashima and Dead Sea were made on the PC; their projects are not in the cloud (they are finished).

## Without a Claude subscription: free claude.ai packets
The two Claude gates can be done in the free claude.ai chat (no API, no subscription): the dashboard's
"Or do it with free Claude" card copies one packet (rules + draft + raw sources ≈ 75k characters for the fact check;
photo list + every sentence with its time ≈ 38k characters + 9 contact-sheet images for the plan). You paste Claude's
answer back; `packet.mjs` checks it (fact check: all scenes, ~2,000 words, no banned phrases or source tags; plan: valid
JSON, every scene, times on cues, photos exist, no "junk" photo used, real place ≥ 50%) and only then writes the files
and starts the next step. Online, the PC puts the packet and contact sheets into `state/<slug>/` and applies the answer
on its next sync. Your time: ~10–15 minutes per video for both gates. Limits: the free plan's message limit (one packet
per gate usually fits), and Claude must be asked again if the answer fails the check (the error says what to fix).

## Phase 2 notes (kept for reference)
1. Repo `strange-earth-auto` (public recommended for free minutes) with scripts/, graphics kit, render.yml; secrets
   ENV_FILE (AI33 key) like QS Wears; `cloud.mjs push|run|pull <slug>` in the style of `qswears-auto/gh.mjs`.
2. Delivery render + mix in the cloud (matrix per scene), final mp4 downloaded back to `output/strange-earth/`.
3. Dashboard as a Cloudflare Worker (same API as the local one, state in the repo) so approvals work from the phone.
4. Claude scheduled task every 2–3 h with `CLAUDE-TASK.md`.

## Trial: Hashima Island (2026-11-28)

| Stage | Result | Time |
|---|---|---|
| Research | 3 Wikipedia articles + 4 reference pages (Guardian ×2, Telegraph = cookie wall, Japan Times). OmniRoute web search returned **nothing**, so the stage now falls back to the Wikipedia article's own reference links | 4 min |
| Script draft (free LLM) | 2,308 words, but **not usable**: invented dates (UNESCO "1959", coal "1910", Mitsubishi "1927"), invented numbers ("24,000 workers", "500 m cliffs"), "Narrator:" and "[S1]" left in the text, metric first. First run hung on rate limits until the per-scene prompts were cut down | 25 min |
| Fact check (Claude) | rewritten scene by scene from the raw sources, 2,064 words, every number sourced (`factcheck.md`) | ~25 min |
| Approve script (you) | approved (the dashboard click did not register once; the page now only redraws when something changed) | — |
| Voice | ai33 Adam, **15,466 credits**, 13.4 min | 6 min |
| Photos | 170 downloaded, but ~40 were the wrong place (Hashima city in Gifu, Takashima in Matsuura, COVID notices, 3D anaglyphs). Fixed for next time: photos must mention the place (`photoKeywords`, `photoExclude` in queue.json). Contact-sheet ordering bug fixed (xstack) | 14 min |
| Scene plan (Claude) | 172 shots, 105 photos, **real place 73%**, AI 0%, 13 big numbers, globe + pin, 8 music sections, 3 thumbnails (`work/make-edit.mjs` → `edit.json`) | ~30 min |
| Draft render (PC) | 12 scenes + draft mix + frame sheets + 720p preview in the release. Scene 12 hung once (process died); the draft stage now only re-renders missing/changed scenes | ~2 h (slow PC) |
| Claude check of the draft | Kuni Sato quote card was a tiny caption on an empty page → big centred `quote` item added (final only) | — |
| Approve draft (you) | approved in chat (the online button was not used yet) | — |
| Delivery + mix (cloud) | 12 parallel scene jobs + mix on GitHub Actions; 13:24, 1080p, **-14.0 LUFS**, no watermark, 223 captions | ~25 min incl. bundle upload + 1.1 GB download |
| Description + thumbnails | 3,083 chars, 12 chapters, 6 sources, 20 photo authors; thumbs "NO ONE / LIVES HERE", "5,259 / PEOPLE", "BUILT / ON COAL" (thumb 3 re-done: the red ring pointed at empty sea) | 2 min |

Cloud is much faster than this PC: a draft scene took 2 min in the cloud vs ~8 min here, so drafts can move to the cloud too (follow-up).

**Lesson:** the free LLM is fine for research gathering and a first outline, but the script and the photo choice must go
through Claude every time. With Claude doing both gates, the result matches the hand-made videos (same kit, same rules).
