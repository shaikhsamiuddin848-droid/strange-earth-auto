// Stage "script": outline (1 call) + one call per scene (so the length lands at ~1,500 words) → script.md, voiceover-ai.txt, publish.json
// Free LLM writes the draft from research/facts.md + the raw sources. A Claude fact check (stage "factcheck") follows before the user sees it.
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { ROOT, dirOf, topicOf, ask, logTo, readJson, writeJson, llmAvailable } from "../lib.mjs";

const RULES = `Channel: STRANGE EARTH (@StrangeEarth99), faceless documentary about the strangest REAL places on Earth. US audience, American spelling, miles/feet/°F first with metric after.
Voice: calm, firm documentary narrator; sometimes second person ("If you stood here..."). Short spoken sentences. No lists, no headings, no emojis, no stage directions inside the narration.
Rules: every claim must come from the research facts below (never invent numbers, names or dates); say "scientists think" / "by some estimates" where it is not settled.
Never say "This is real", "Welcome to Strange Earth", "smash that like button" or "in this video". No hype words like "insane", "mind-blowing".
Hook in the first 15 seconds: the strangest concrete fact + a question.
Structure (discovery formula): cold open on the place + ONE "impossible" fact in the first 30 s → the story of how we found out (expeditions, real people, dates) or a layer-by-layer descent → today's risk / race (who is drilling, mining, racing, what the newest evidence says). Keep the danger / human story.
Title formats that win: "What They Found Under ___", "The ___ That Shouldn't Exist", "We Were Wrong About ___", "Why Scientists Are Drilling Into ___", or a concrete claim/number + tension. Honest: never "NASA CONFIRMED", "SHOCKING", "BREAKING", "UNREAL" or ALL-CAPS hype.`;

const jsonOf = (t) => { const m = t.match(/\{[\s\S]*\}/); if (!m) throw new Error("no JSON in answer"); return JSON.parse(m[0]); };
const words = (s) => (s.match(/\b[\w'’-]+\b/g) || []).length;

export default async function script(slug) {
  const t = topicOf(slug), dir = dirOf(slug), log = logTo(slug, "script");
  if (!llmAvailable()) { log("no free LLM here: Claude writes the script from the sources (dashboard → free-Claude packet)"); return { byClaude: true }; }
  const facts = readFileSync(path.join(dir, "research/facts.md"), "utf8");
  const sources = readJson(path.join(dir, "research/sources.json"), []);
  const n = 10, perScene = Math.round(1500 / (n - 0.5)); // every video under 12 minutes (user, 31 Dec 2026)
  // 1. outline
  const outline = jsonOf(await ask(`${RULES}\n\nTOPIC: ${t.topic}\nANGLE: ${t.angle || "danger / human story first"}\n\nRESEARCH FACTS:\n${facts.slice(0, 30000)}\n\n---\nPlan a ${n}-scene, 9–11 minute documentary (format: cold open on the place + one impossible fact → how we found out (expeditions, people, dates) or a layer-by-layer descent → the people it affected / the danger → today's risk or race → what happens next). Scene ${n} is a short ending (~70 words) that leaves one last strange thought (no subscribe request).
Return ONLY JSON: {"title": "<under 60 chars; a discovery format (What They Found Under ___ / The ___ That Shouldn't Exist / We Were Wrong About ___ / Why Scientists Are Drilling Into ___) or a concrete claim or number + tension; never 'This Is Real', NASA CONFIRMED, SHOCKING, BREAKING>", "altTitles": ["", ""], "hook": "<2 sentences for the YouTube description>", "tags": ["10-14 search tags"], "pin": {"name": "<PLACE NAME>", "country": "<REGION · COUNTRY>", "lat": 0.0, "lon": 0.0}, "scenes": [{"n": 1, "title": "<3-5 words>", "beats": "<what this scene tells, in order>", "facts": ["<the exact facts from the list it uses, with [S#]>"], "pin": {"name": "<ONLY when the video visits several places: the place of THIS scene>", "country": "", "lat": 0.0, "lon": 0.0}, "visual": "<which real photos/maps/numbers would show it>", "photoQueries": ["<3 short Wikimedia Commons search phrases for real photos of what this scene shows>"]}]}
Leave the scene "pin" out when the whole video is about one place.`, { json: true, maxTokens: 8000 }));
  if (!outline.scenes || outline.scenes.length < n - 2) throw new Error(`outline has ${outline.scenes?.length} scenes`);
  outline.scenes = outline.scenes.filter((x) => x && x.title).slice(0, n).map((x, i) => { const { pin: q, ...y } = x, ok = q && q.name && !/^<|ONLY when/i.test(q.name) && (+q.lat || +q.lon); return { ...y, ...(ok ? { pin: q } : {}), n: i + 1 }; }); // free models add unnumbered extra scenes
  writeJson(path.join(dir, "research/outline.json"), outline);
  log(`✓ outline: "${outline.title}" · ${outline.scenes.length} scenes`);
  // 2. scenes, one by one, each sees the previous scene's last lines so it flows
  const vo = [];
  const factLines = facts.split("\n").filter((l) => /^\s*-\s*\[S\d+\]/.test(l));
  const relevant = (s) => { // facts that share words with this scene's beats (keeps prompts small: free tiers limit tokens per minute)
    const w = new Set(`${s.title} ${s.beats} ${(s.facts || []).join(" ")}`.toLowerCase().match(/[a-z0-9]{4,}/g) || []);
    return factLines.map((l) => [l, (l.toLowerCase().match(/[a-z0-9]{4,}/g) || []).filter((x) => w.has(x)).length]).filter((x) => x[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 30).map((x) => x[0]).join("\n");
  };
  for (const s of outline.scenes) {
    const target = s.n === outline.scenes.length ? 70 : perScene;
    let text = "";
    for (let k = 0; k < 3; k++) {
      text = (await ask(`${RULES}\n\nTOPIC: ${t.topic}\nVIDEO TITLE: ${outline.title}\nFULL OUTLINE: ${outline.scenes.map((x) => `${x.n}. ${x.title}`).join(" | ")}\n\nRESEARCH FACTS FOR THIS SCENE:\n${relevant(s)}\n\nPREVIOUS SCENE ENDED WITH: ${vo.length ? vo.at(-1).slice(-400) : "(this is the opening: start with the hook)"}\n\n---\nWrite the narration for scene ${s.n} "${s.title}": ${s.beats}\nUse these facts: ${(s.facts || []).join(" ; ")}\nLength: ${target - 15}–${target + 20} words, ONE paragraph of spoken narration only. ${s.n === 1 ? "Open with the strangest concrete fact, end with the questions the video will answer." : "Do not repeat earlier scenes; do not greet; continue the story."} Write numbers as digits. Output only the narration.`, { maxTokens: 1500 })).replace(/^\s*(\*\*)?(Scene|Narration)[^\n]*\n/i, "").replace(/[*#_]/g, "").replace(/\s*\n+\s*/g, " ").trim();
      const w = words(text);
      if (w >= target * 0.75 && w <= target * 1.5) break;
      log(`  scene ${s.n}: ${w} words (want ~${target}), retry`);
    }
    vo.push(text);
    log(`✓ scene ${s.n}: ${words(text)} words`);
  }
  // 3. checks
  const warn = [], total = vo.reduce((a, v) => a + words(v), 0);
  if (total < 1300 || total > 1720) warn.push(`${total} words (needs 1350–1650)`);
  if (/this is real|welcome to strange earth|smash|in this video/i.test(vo.join(" "))) warn.push("banned phrase in narration");
  if (outline.title.length > 65 || /this is real/i.test(outline.title)) warn.push("title breaks the title rule");
  // 4. files
  const md = `# ${slug}\n\nChannel: Strange Earth (strange-earth) · style: footage · 9–11 min (~1,500 words)\nRules: channels/strange-earth/rules.md\nTitle: ${outline.title}\nAlt titles: ${(outline.altTitles || []).map((a) => `"${a}"`).join(" · ")}\nFormat: one place, deep · DRAFT written by the free LLM (Strange Earth Auto), fact-checked by Claude before approval\n\n` +
    outline.scenes.map((s, i) => `## Scene ${s.n}: ${s.title}\n**VISUAL:** ${s.visual || ""}\n\n**VO:** ${vo[i]}\n`).join("\n") +
    `\n## Sources\n${sources.map((s) => `- ${s.title}: ${s.url}`).join("\n")}\n`;
  writeFileSync(path.join(dir, "script.md"), md);
  writeFileSync(path.join(dir, "voiceover-ai.txt"), vo.join("\n\n") + "\n");
  writeJson(path.join(dir, "publish.json"), { title: outline.title, hook: outline.hook, tags: [...new Set([...(outline.tags || []), "strange places on earth", "Strange Earth"])], titleIdeas: outline.altTitles || [] });
  log(`script: ${total} words (~${(total / 155).toFixed(1)} min) ${warn.length ? "⚠ " + warn.join(" · ") : "✓ checks ok"}`);
  return { words: total, warn };
}
