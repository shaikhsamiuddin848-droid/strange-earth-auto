// "Free Claude packet": the two Claude gates done by hand in the free claude.ai chat (no subscription, no API).
// buildPacket(slug, gate) → { text, images } : one prompt with everything Claude needs (copy → paste into claude.ai, upload the images)
// applyAnswer(slug, gate, answer)           : parse Claude's reply, check it against the channel rules, write the files, open the next step
//   node projects/strange-earth-auto/packet.mjs build <slug> <factcheck|plan>      → work/packet-<gate>.txt
//   node projects/strange-earth-auto/packet.mjs apply <slug> <factcheck|plan> <answer.txt>
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { ROOT, dirOf, readJson, writeJson, setStage, loadState, rel, topicOf } from "./lib.mjs";
import { useClips, clipRule, clipTag } from "./stages/clips-core.mjs";

const RULES = readFileSync(path.join(ROOT, "channels/strange-earth/rules.md"), "utf8").replace(/\r/g, "");
const words = (s) => (s.match(/\b[\w'’-]+\b/g) || []).length;

// ---------------------------------------------------------------- packets
// no free-LLM draft yet (cloud without an LLM key): Claude writes the script from the raw sources and checks it in one go
export const writeMode = (slug) => { const f = path.join(dirOf(slug), "voiceover-ai.txt"); return !existsSync(f) || !readFileSync(f, "utf8").trim(); };
function writePacket(slug) {
  const d = dirOf(slug), t = topicOf(slug) || { topic: slug };
  const sources = readJson(path.join(d, "research/sources.json"), []);
  const request = loadState(slug).stages.factcheck.request;
  const src = sources.map((s) => {
    const f = path.join(d, "research", s.file);
    const body = existsSync(f) ? readFileSync(f, "utf8").replace(/\r/g, "") : "";
    return `### SOURCE ${s.id}: ${s.title}\n${s.url}\n\n${body.slice(0, s.kind === "wikipedia" ? 25000 : 9000)}`;
  }).join("\n\n");
  return `You are the writer and fact checker for the faceless YouTube documentary channel STRANGE EARTH (@StrangeEarth99).
TOPIC: ${t.topic}${t.angle ? "\nANGLE: " + t.angle : ""}
Below are the channel rules and the RAW SOURCES (Wikipedia articles and the news/science pages they cite).

YOUR JOB: write the full narration of a 9–11 minute documentary, using ONLY facts from the RAW SOURCES.
- 10 or 11 scenes. Each scene is ONE paragraph of spoken narration, about 130–160 words; the last scene about 70 words. Total 1,380–1,640 words: the video must stay UNDER 12 minutes.
- Format "one place, deep": the strangest concrete fact as the hook (first 15 seconds) + a question → how it formed / works → the people it affected (deaths, accidents, rescues, human stories) → the science → what it is like today → what happens next.
- Every number, date and name must be in the sources. Say "scientists think" / "by some estimates" where it is not settled. Attribute disputed claims. No invented quotes, people or details.
- No "This Is Real", "Welcome to Strange Earth", "in this video", no hype words; American spelling; miles/feet/°F first, metric after; numbers written so they read well aloud; no lists, headings or stage directions inside the narration.
- Title: under 60 characters: a discovery format ("What They Found Under ___", "The ___ That Shouldn't Exist", "We Were Wrong About ___", "Why Scientists Are Drilling Into ___") or a concrete claim/number + tension; honest, never "NASA CONFIRMED" / "SHOCKING" / "BREAKING". Hook: 2 sentences for the YouTube description.${request ? `\n- THE CHANNEL OWNER ASKED FOR THESE CHANGES: ${request}` : ""}

ANSWER IN EXACTLY THIS FORMAT (plain text, nothing before or after, keep the <<< >>> markers):
<<<TITLE>>>
the title
<<<HOOK>>>
two sentences
<<<PIN>>>
PLACE NAME | REGION · COUNTRY | latitude (decimal, e.g. 44.4280) | longitude (decimal, e.g. -110.5885)
<<<TAGS>>>
10–14 YouTube search tags, comma separated
<<<PHOTOS>>>
1: 3 short Wikimedia Commons search phrases for REAL photos of what scene 1 shows, separated by ;
2: …
(one line per scene)
<<<SCENE 1: short scene title>>>
narration paragraph
<<<SCENE 2: short scene title>>>
narration paragraph
… (every scene)
<<<FACTCHECK>>>
- which source supports the key numbers (e.g. "S1: 1,000 hot springs"), and anything you left out because the sources disagree

========== CHANNEL RULES ==========
${RULES}

========== RAW SOURCES ==========
${src}
`;
}

function factcheckPacket(slug) {
  if (writeMode(slug)) return writePacket(slug);
  const d = dirOf(slug);
  const vo = readFileSync(path.join(d, "voiceover-ai.txt"), "utf8").replace(/\r/g, "").trim().split(/\n\s*\n/);
  const script = readFileSync(path.join(d, "script.md"), "utf8");
  const titles = [...script.matchAll(/^##\s+Scene\s+(\d+)\s*:\s*(.+)$/gm)].map((m) => m[2].trim());
  const pub = readJson(path.join(d, "publish.json"), {});
  const sources = readJson(path.join(d, "research/sources.json"), []);
  const request = loadState(slug).stages.factcheck.request;
  const src = sources.map((s) => {
    const f = path.join(d, "research", s.file);
    const body = existsSync(f) ? readFileSync(f, "utf8").replace(/\r/g, "") : "";
    return `### SOURCE ${s.id}: ${s.title}\n${s.url}\n\n${body.slice(0, s.kind === "wikipedia" ? 22000 : 8000)}`;
  }).join("\n\n");
  return `You are the fact checker and editor for the faceless YouTube documentary channel STRANGE EARTH (@StrangeEarth99).
Below are: the channel rules, a DRAFT narration written by a free AI model (it often invents dates and numbers), and the RAW SOURCES.

YOUR JOB
1. Check every number, date, name and claim in the narration against the RAW SOURCES only. Fix anything the sources do not support, soften what is unsettled ("by some estimates", "scientists think"), cut invented details. Attribute disputed claims ("South Korea says…").
2. Fix rule breaks: hook in the first 15 seconds (strangest concrete fact + a question), no "This Is Real" / "Welcome to Strange Earth" / "in this video", no hype words, American spelling, miles/feet/°F first with metric after, no repeated content between scenes, a strong ending.
3. Keep it about 1,500 words in total (9–11 minutes, always UNDER 12): ${vo.length} scenes, each one paragraph of spoken narration (about ${Math.round(1500 / Math.max(1, vo.length))} words; the last scene shorter). Write numbers so they read well aloud.
4. Title: under 60 characters: a discovery format ("What They Found Under ___", "The ___ That Shouldn't Exist", "We Were Wrong About ___", "Why Scientists Are Drilling Into ___") or a concrete claim/number + tension; honest, never "NASA CONFIRMED" / "SHOCKING" / "BREAKING". Hook: 2 sentences for the YouTube description.${request ? `\n5. THE CHANNEL OWNER ASKED FOR THESE CHANGES: ${request}` : ""}

ANSWER IN EXACTLY THIS FORMAT (plain text, no other text before or after, keep the <<< >>> markers):
<<<TITLE>>>
the title
<<<HOOK>>>
two sentences
<<<SCENE 1: short scene title>>>
narration paragraph
<<<SCENE 2: short scene title>>>
narration paragraph
… (all ${vo.length} scenes)
<<<FACTCHECK>>>
- short list of what you changed and why

========== CHANNEL RULES ==========
${RULES}

========== DRAFT (title: ${pub.title || ""}) ==========
${vo.map((p, i) => `<<<SCENE ${i + 1}: ${titles[i] || ""}>>>\n${p}`).join("\n")}

========== RAW SOURCES ==========
${src}
`;
}

function planPacket(slug) {
  const d = dirOf(slug);
  const plan = readJson(path.join(d, "vo/plan.json"));
  const index = readJson(path.join(d, "footage/index.json"), []);
  const outline = readJson(path.join(d, "research/outline.json"), {});
  const pub = readJson(path.join(d, "publish.json"), {});
  const request = loadState(slug).stages.plan.request;
  const sheets = readdirSync(path.join(d, "work/photos")).filter((f) => /^contact-\d+\.jpg$/.test(f)).sort((a, b) => parseInt(a.slice(8)) - parseInt(b.slice(8)));
  const cues = Object.keys(plan).sort().map((n) => `SCENE ${n} (length ${plan[n].sceneSeconds}s)\n${plan[n].cues.map((c) => `  ${c[0].toFixed(2)}  ${c[1]}`).join("\n")}`).join("\n");
  const photos = index.map((x) => `${x.id} | ${x.clip ? clipTag(x) + " | " : ""}${x.title.slice(0, 80)} | ${(x.desc || "").slice(0, 120)} | ${(x.date || "").slice(0, 10)}`).join("\n");
  const p = outline.pin || {};
  return `You are the picture editor for the faceless YouTube documentary channel STRANGE EARTH (@StrangeEarth99).
Video: "${pub.title || slug}" about ${p.name || slug} (${p.country || ""}; lat ${p.lat ?? "?"}, lon ${p.lon ?? "?"}).
I am attaching ${sheets.length} CONTACT SHEETS (images, 20 numbered photos each: c001, c002, …; vNN = moving VIDEO CLIPS, the sheet shows one frame of each). LOOK AT EVERY PHOTO. Below: the photo list (title | description | date) and every narration sentence with its start time in seconds.

YOUR JOB: choose the picture for every sentence and return an edit plan.
Rules (the channel's view count depends on them):
- At least 50% of the video must show the REAL place (photos of the place, any year, plus the globe). Never show a photo of a DIFFERENT place while the narration talks about this place. If the video visits SEVERAL places, "this place" is the place that scene talks about: match every photo to the scene's own place, and give "pins" (see the answer shape) for every scene about another place than the one above, else the globe shows the wrong country. Some photos in the list are a different place with the same name, notices, or junk: mark them "junk" and never use them.
- One shot every 3.5–7 seconds; each shot starts exactly on a sentence start time of that scene ("t" = seconds from the scene start; the first shot of every scene is t: 0). Never the same photo twice in a row; vary wide / close / detail.
${clipRule(index, "ph:")}- Scene 01: strongest real photos for the hook; one "g:globe" shot (zoom to the place) and "pin": true on the photo right after it, within the first 60 seconds.
- 5–10 big numbers on key facts: shot "g:soil" with "num": {"big": "<span class=\\"num\\">5,259</span>", "unit": "people lived here in 1959", "to": 5259} (only figures the narration says). Key years/dates: "g:soil" with "big": {"text": "1974", "sub": "short line"}. Quotes said in the narration: "g:paper" with "quote": {"text": "…", "by": "WHO · WHEN"}.
- "note": "SHORT CAPTION" on photos where it adds information (place, year, what we see); not on every shot. Notes must be TRUE for that photo.
- "pos": "50% 10%" on portrait photos so heads/tops are not cut.
- music: 5–8 sections, each [track, first scene] with tracks: night-vigil (danger), floating-cities (wonder), echoes-of-time (history/mystery), lost-time (endings).
- thumbs: 3 options {"img": "cNNN", "l1": "2-4 HEAVY", "l2": "WORDS", "pos": "50% 50%", "zoom": "130%", "size": "170", "tag": "REAL PHOTO · PLACE", "news": {"tag": "RED LABEL, 2-4 WORDS", "head": "2-3 BIG WORDS!", "glow": "x,y,r", "arrow": "x,y,rot"}}; the words must NOT repeat the title; one big focal object; sharp photo. "news" is the second, news-style set (red label + white headline bar on the same photo, 1280x720 frame): glow = red hot-spot on the focal object, arrow points at it (optional ring "x,y,r" = green circle, optional "b": "cNNN" for a split second photo); the headline must still be true to the video (no "BREAKING", no "LIVE", no NASA/CNN or other logos).${request ? `\n- THE CHANNEL OWNER ASKED FOR THESE CHANGES: ${request}` : ""}

ANSWER WITH ONE JSON CODE BLOCK ONLY, in this shape:
\`\`\`json
{
 "kinds": { "c001": "place", "c002": "context", "c003": "junk" },
 "scenes": {
  "01": [ { "t": 0, "s": "ph:c094", "note": "9 MILES OFF NAGASAKI" }, { "t": 3.38, "s": "ph:c147" }, { "t": 47.83, "s": "g:globe" }, { "t": 55.18, "s": "ph:c071", "pin": true } ],
  "02": [ { "t": 0, "s": "ph:c109" }, { "t": 2.76, "s": "g:soil", "big": { "text": "c. 1810", "sub": "coal found" } } ]
 },
 "pins": { "07": { "name": "MOUNT SINABUNG", "country": "NORTH SUMATRA · INDONESIA", "lat": 3.17, "lon": 98.392 } },
 "music": [["night-vigil", "01"], ["echoes-of-time", "02"]],
 "thumbs": [ { "img": "c147", "l1": "NO ONE", "l2": "LIVES HERE", "pos": "70% 50%", "zoom": "150%", "size": "150", "tag": "REAL PHOTO · HASHIMA" } ]
}
\`\`\`
pins: only when the video visits several places; leave it out for one place. kinds: "place" = the real place (any year) · "context" = related but not the place · "junk" = never use. Give a kind for EVERY photo. Include EVERY scene (${Object.keys(plan).sort().join(", ")}).

========== PHOTOS (id | title | description | date) ==========
${photos}

========== NARRATION (start time in seconds | sentence) ==========
${cues}
`;
}

export function buildPacket(slug, gate) {
  const text = gate === "factcheck" ? factcheckPacket(slug) : gate === "plan" ? planPacket(slug) : null;
  if (!text) throw new Error("gate must be factcheck or plan");
  const d = dirOf(slug);
  writeFileSync(path.join(d, `work/packet-${gate}.txt`), text);
  const images = gate === "plan" ? readdirSync(path.join(d, "work/photos")).filter((f) => /^contact-\d+\.jpg$/.test(f)).sort((a, b) => parseInt(a.slice(8)) - parseInt(b.slice(8))).map((f) => rel(path.join(d, "work/photos", f))) : [];
  return { text, images, chars: text.length };
}

// ---------------------------------------------------------------- answers
function applyFactcheck(slug, ans) {
  const d = dirOf(slug);
  const t = ans.replace(/\r/g, "");
  const sec = (name) => (t.match(new RegExp(`<<<${name}>>>\\s*([\\s\\S]*?)(?=\\n<<<|$)`)) || [, ""])[1].trim();
  const title = sec("TITLE").split("\n")[0].replace(/^["“]|["”]$/g, "").trim(), hook = sec("HOOK").replace(/\s*\n\s*/g, " ");
  const scenes = [...t.matchAll(/<<<SCENE\s+(\d+)\s*:\s*([^>]*)>>>\s*([\s\S]*?)(?=\n<<<|$)/g)].map((m) => ({ n: +m[1], title: m[2].trim(), vo: m[3].replace(/\s*\n+\s*/g, " ").trim() }));
  const write = writeMode(slug);
  const old = write ? [] : readFileSync(path.join(d, "voiceover-ai.txt"), "utf8").replace(/\r/g, "").trim().split(/\n\s*\n/);
  const errs = [];
  if (!title) errs.push("no <<<TITLE>>> section");
  if (write ? scenes.length < 11 || scenes.length > 14 : scenes.length !== old.length) errs.push(`${scenes.length} scenes in the answer, the video needs ${write ? "12–13" : old.length}`);
  let pin = null;
  if (write) {
    const p = sec("PIN").split("\n")[0].split("|").map((x) => x.trim());
    if (p.length >= 4 && isFinite(parseFloat(p[2])) && isFinite(parseFloat(p[3]))) pin = { name: p[0], country: p[1], lat: parseFloat(p[2]), lon: parseFloat(p[3]) };
    else errs.push("<<<PIN>>> must be: NAME | REGION · COUNTRY | latitude | longitude");
  }
  scenes.forEach((s, i) => { if (s.n !== i + 1) errs.push(`scene numbers out of order at ${s.n}`); if (words(s.vo) < 40) errs.push(`scene ${s.n} is almost empty`); });
  const total = scenes.reduce((a, s) => a + words(s.vo), 0);
  if (total < 1300 || total > 1720) errs.push(`${total} words (needs 1350–1650)`); // every video under 12 minutes (user, 31 Dec 2026)
  const all = scenes.map((s) => s.vo).join(" ");
  if (/this is real|welcome to strange earth|in this video|\[S\d+\]|narrator:/i.test(all)) errs.push("narration still has a banned phrase / source tag / 'Narrator:'");
  if (errs.length) throw new Error("Claude's answer was not used: " + errs.join("; ") + ". Ask Claude to answer again in the exact format.");
  const warn = [];
  if (title.length > 65) warn.push(`title is ${title.length} characters`);
  // files
  if (write) return applyWritten(slug, { title, hook, pin, scenes, total, warn, notes: sec("FACTCHECK"), tags: sec("TAGS"), photos: sec("PHOTOS") });
  const script = readFileSync(path.join(d, "script.md"), "utf8").replace(/\r/g, "");
  const visual = Object.fromEntries([...script.matchAll(/^##\s+Scene\s+(\d+)[^\n]*\n\*\*VISUAL:\*\*\s*([^\n]*)/gm)].map((m) => [+m[1], m[2]]));
  const head = script.split(/\n## Scene 1:/)[0].replace(/^Title: .*$/m, `Title: ${title}`).replace(/^Format: .*$/m, "Format: one place, deep · draft by the free LLM, fact-checked + rewritten by Claude (free claude.ai, see factcheck.md)");
  const sources = (script.match(/\n## Sources\n[\s\S]*$/) || ["\n## Sources\n"])[0];
  writeFileSync(path.join(d, "script.md"), `${head}\n` + scenes.map((s) => `## Scene ${s.n}: ${s.title}\n**VISUAL:** ${visual[s.n] || ""}\n\n**VO:** ${s.vo}\n`).join("\n") + sources);
  writeFileSync(path.join(d, "voiceover-ai.txt"), scenes.map((s) => s.vo).join("\n\n") + "\n");
  const pub = readJson(path.join(d, "publish.json"), {});
  writeJson(path.join(d, "publish.json"), { ...pub, title, hook: hook || pub.hook });
  writeFileSync(path.join(d, "factcheck.md"), `# Fact check: ${slug} (Claude, free claude.ai, ${new Date().toISOString().slice(0, 10)})\n\n${sec("FACTCHECK") || "(no notes given)"}\n\nResult: ${total} words, ${scenes.length} scenes. Title: "${title}"\n`);
  setStage(slug, "factcheck", { status: "done", note: `free Claude: ${total} words${warn.length ? " · ⚠ " + warn.join(", ") : ""}`, request: null, error: null });
  setStage(slug, "approve_script", { status: "waiting" });
  return { words: total, title, warn };
}

// a script Claude wrote from the sources: script.md, voiceover-ai.txt, publish.json, research/outline.json (pin + photo searches for the photo stage)
function applyWritten(slug, { title, hook, pin, scenes, total, warn, notes, tags, photos }) {
  const d = dirOf(slug), t = topicOf(slug) || { topic: slug };
  const sources = readJson(path.join(d, "research/sources.json"), []);
  const q = Object.fromEntries(photos.split("\n").map((l) => l.match(/^\s*(\d+)\s*[:.)-]\s*(.+)$/)).filter(Boolean).map((m) => [+m[1], m[2].split(/[;|]/).map((x) => x.trim()).filter(Boolean).slice(0, 4)]));
  if (Object.keys(q).length < scenes.length / 2) warn.push("few photo searches given; the photo stage also searches the place name");
  writeFileSync(path.join(d, "script.md"), `# ${slug}\n\nChannel: Strange Earth (strange-earth) · style: footage · 9–11 min (~1,500 words)\nRules: channels/strange-earth/rules.md\nTitle: ${title}\nFormat: one place, deep · written + fact-checked by Claude (free claude.ai) from the raw sources, see factcheck.md\n\n`
    + scenes.map((s) => `## Scene ${s.n}: ${s.title}\n**VISUAL:** ${(q[s.n] || []).join(" · ")}\n\n**VO:** ${s.vo}\n`).join("\n")
    + `\n## Sources\n${sources.map((s) => `- ${s.title}: ${s.url}`).join("\n")}\n`);
  writeFileSync(path.join(d, "voiceover-ai.txt"), scenes.map((s) => s.vo).join("\n\n") + "\n");
  const tagList = tags.split(/[,\n]/).map((x) => x.replace(/^#/, "").trim()).filter(Boolean).slice(0, 16);
  writeJson(path.join(d, "publish.json"), { title, hook, tags: [...new Set([...tagList, "strange places on earth", "Strange Earth"])], titleIdeas: [] });
  writeJson(path.join(d, "research/outline.json"), { title, pin, scenes: scenes.map((s) => ({ n: s.n, title: s.title, photoQueries: q[s.n] || [] })) });
  writeFileSync(path.join(d, "factcheck.md"), `# Script: ${slug} (written + fact-checked by Claude, free claude.ai, ${new Date().toISOString().slice(0, 10)})\n\n${notes || "(no notes given)"}\n\nResult: ${total} words, ${scenes.length} scenes. Title: "${title}" · Pin: ${pin.name}, ${pin.country} (${pin.lat}, ${pin.lon})\n`);
  setStage(slug, "script", { status: "done", note: "written by Claude (free claude.ai)" });
  setStage(slug, "factcheck", { status: "done", note: `free Claude wrote + checked it: ${total} words, ${scenes.length} scenes${warn.length ? " · ⚠ " + warn.join(", ") : ""}`, request: null, error: null });
  setStage(slug, "approve_script", { status: "waiting" });
  return { words: total, title, warn, written: true };
}

async function applyPlan(slug, ans) {
  const d = dirOf(slug);
  const m = ans.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, ans.slice(ans.indexOf("{"), ans.lastIndexOf("}") + 1)];
  let j;
  try { j = JSON.parse(m[1]); } catch (e) { throw new Error("Claude's answer is not valid JSON (" + e.message.slice(0, 80) + "). Ask Claude: 'answer again with only the JSON code block'."); }
  const plan = readJson(path.join(d, "vo/plan.json")), index = readJson(path.join(d, "footage/index.json"), []);
  const ids = new Set(index.map((x) => x.id)), errs = [];
  for (const n of Object.keys(plan)) if (!j.scenes?.[n]?.length) errs.push(`scene ${n} missing`);
  for (const [n, beats] of Object.entries(j.scenes || {})) {
    if (!plan[n]) { errs.push(`unknown scene ${n}`); continue; }
    beats.forEach((b, i) => {
      if (typeof b.t !== "number" || !b.s) errs.push(`scene ${n} shot ${i + 1}: needs "t" and "s"`);
      if (i === 0 && b.t !== 0) b.t = 0;
      if (i > 0 && b.t <= beats[i - 1].t) errs.push(`scene ${n}: times not increasing at ${b.t}`);
      if (b.t >= plan[n].sceneSeconds) errs.push(`scene ${n}: shot at ${b.t}s is after the scene ends`);
      if (/^ph:/.test(b.s) && !ids.has(b.s.slice(3))) errs.push(`scene ${n}: no photo ${b.s.slice(3)}`);
      if (/^ph:/.test(b.s) && j.kinds?.[b.s.slice(3)] === "junk") errs.push(`scene ${n}: uses ${b.s.slice(3)} which it marked junk`);
      if (/^g:/.test(b.s) && !["g:globe", "g:soil", "g:paper"].includes(b.s)) errs.push(`scene ${n}: unknown graphic ${b.s}`);
    });
  }
  if (errs.length) throw new Error("Claude's plan was not used: " + errs.slice(0, 8).join("; ") + (errs.length > 8 ? ` (+${errs.length - 8} more)` : "") + ". Paste these errors back to Claude and ask for a corrected JSON.");
  // write kinds + edit.json, then let the real-place gate decide
  for (const x of index) if (j.kinds?.[x.id]) x.kind = x.stock && j.kinds[x.id] === "place" ? "context" : j.kinds[x.id]; // stock footage is never the real place
  writeJson(path.join(d, "footage/index.json"), index);
  useClips(j.scenes, plan, index, "ph:");
  const outline = readJson(path.join(d, "research/outline.json"), {}), old = readJson(path.join(d, "edit.json"), {}), p = outline.pin || {};
  const fmt = (v, pos, neg) => `${Math.abs(v).toFixed(2)}° ${v >= 0 ? pos : neg}`;
  const pin = old.pin && !old.auto ? old.pin : { name: (p.name || slug).toUpperCase(), sub: (p.country || "").toUpperCase(), coords: p.lat != null ? `${fmt(p.lat, "N", "S")} · ${fmt(p.lon, "E", "W")}` : "", lat: p.lat || 0, lon: p.lon || 0 };
  // own place per scene: from the plan, else from the script outline
  const mk = (q) => ({ name: String(q.name).toUpperCase(), sub: String(q.country || q.sub || "").toUpperCase(), coords: `${fmt(+q.lat, "N", "S")} · ${fmt(+q.lon, "E", "W")}`, lat: +q.lat, lon: +q.lon });
  const good = (q) => q && q.name && q.lat != null && q.lon != null && Math.abs(+q.lat) <= 90 && Math.abs(+q.lon) <= 180, pins = {};
  for (const n of Object.keys(plan)) { const q = [j.pins?.[n], (outline.scenes || []).find((s) => +s.n === +n)?.pin].find(good); if (q) pins[n] = mk(q); }
  const several = /\bcompilation\b/i.test((topicOf(slug) || {}).topic || "") || /^\s*\d+\s+\D*\bplaces\b/i.test(outline.title || "");
  const usesMap = Object.keys(plan).filter((n) => !pins[n] && (j.scenes[n] || []).some((b) => b.s === "g:globe" || b.pin));
  if (several && !Object.keys(pins).length && usesMap.length > 1) throw new Error(`Claude's plan was not used: this video visits several places, but the plan has no "pins"; the globe would show ${pin.name} in scenes ${usesMap.join(", ")}. Give "pins" (name, country, lat, lon) for every scene about another place.`);
  writeJson(path.join(d, "edit.json"), { pin, ...(Object.keys(pins).length ? { pins } : {}), scenes: j.scenes, music: j.music || [], thumbs: (j.thumbs || []).filter((t) => ids.has(t.img)).slice(0, 3), by: "free claude.ai" });
  const { buildScenes } = await import("./build-scenes.mjs");
  const b = buildScenes(slug);
  if (b.realPct < 50) throw new Error(`plan saved, but the real place is only ${b.realPct}% (rule: 50%+). Ask Claude to use more photos of the place instead of context/graphics.`);
  setStage(slug, "plan", { status: "done", note: `free Claude: ${b.summary}${b.warn.length ? " · " + b.warn.length + " warnings" : ""}`, request: null, error: null });
  // a new plan = a new draft: after a draft was sent back, the old one must never count as done (it would be approved again)
  for (const x of ["draft", "approve_draft", "delivery", "mix", "finish"]) if (loadState(slug).stages[x] && loadState(slug).stages[x].status !== "todo") setStage(slug, x, { status: "todo", note: "", error: null });
  return { summary: b.summary, warn: b.warn };
}

export async function applyAnswer(slug, gate, answer) {
  if (!answer || answer.trim().length < 50) throw new Error("paste Claude's whole answer");
  writeFileSync(path.join(dirOf(slug), `work/answer-${gate}.txt`), answer);
  if (gate === "factcheck") return applyFactcheck(slug, answer);
  if (gate === "plan") return applyPlan(slug, answer);
  throw new Error("gate must be factcheck or plan");
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const [cmd, slug, gate, file] = process.argv.slice(2);
  try {
    if (cmd === "build") { const p = buildPacket(slug, gate); console.log(`✓ work/packet-${gate}.txt (${p.chars} chars)${p.images.length ? ` + upload ${p.images.length} images:\n  ` + p.images.join("\n  ") : ""}`); }
    else if (cmd === "apply") console.log("✓", JSON.stringify(await applyAnswer(slug, gate, readFileSync(file, "utf8"))));
    else console.log(readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(0, 6).join("\n"));
  } catch (e) { console.error("✗", e.message); process.exit(1); }
}
