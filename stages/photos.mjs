// Stage "photos": Wikimedia Commons search (api.wikimedia.org; commons.wikimedia.org's API is blocked on this PC) for the topic + each scene's
// photoQueries → licence check + 1920 px download via the en.wikipedia imageinfo API (curl) → footage/cNNN-*.jpg, credits.json, index.json
// (title, description, query, scene) + numbered contact sheets in work/photos/ for the Claude photo pick.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { dirOf, topicOf, readJson, writeJson, curl, wikiApi, logTo, sleep } from "../lib.mjs";
import { clips } from "./clips.mjs";

const MAX = 170;
const SKIP = /logo|flag of|coat of arms|\bicon\b|signature|seal of|stamp|banknote|coin|\bmap of (the )?world|locator|\.svg|poster|cover|screenshot/i;
const strip = (h) => String(h || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const font = process.platform === "win32" ? "fontfile='C\\:/Windows/Fonts/arialbd.ttf':" : "";

const plain = (x) => String(x || "").normalize("NFD").replace(/\p{M}/gu, "").replace(/[đĐ]/g, "d").replace(/[-–—_]/g, " ").toLowerCase();
// The real places a script talks about ("Deer Cave", "Gunung Mulu National Park"), searched by name: a scene's own search words are often only a mood
// ("cave mist rising") and never find them (caves-own-weather 2026-12-29: the Borneo half was shown with photos of the Vietnam cave).
// From the narration (names with a geographic word) and the Wikipedia articles in its sources → [[name, scene], …]
const GEO = "Cave|Caves|Cavern|Chamber|Park|Reserve|Lake|Mount|Mountains?|Volcano|Crater|River|Island|Islands|Valley|Canyon|Desert|Bay|Falls|Glacier|Spring|Springs|Basin|Plateau|Beach|Forest|Mine|Temple|Castle|Fort|Bridge|Dam|Catacombs|Cemetery|Trench|Reef|Rock";
export function placeNames(md) {
  const out = new Map(), add = (n, scene) => { n = n.replace(/^(The|While|From|In|At|Beyond|Near) /, "").trim(); if (n.includes(" ") && ![...out.keys()].some((k) => plain(k) === plain(n))) out.set(n, scene); };
  const W = "\\p{Lu}[\\p{L}'’]+(?:[-–]\\p{Lu}[\\p{L}'’]+)*", re = new RegExp(`\\b(?:${W} ){1,4}(?:${GEO})\\b(?! \\p{Lu})|\\bMount ${W}`, "gu");
  for (const part of md.split(/^## Scene /m).slice(1)) { const vo = (part.split("**VO:**")[1] || "").split(/^## /m)[0]; for (const m of vo.match(re) || []) add(m, parseInt(part) || 0); }
  for (const m of md.matchAll(/^- ([^:|\n]{4,50}): https?:\/\/en\.wikipedia\.org\//gm)) add(m[1], 0);
  return [...out].slice(0, 14);
}

export default async function photos(slug) {
  const t = topicOf(slug), dir = dirOf(slug), log = logTo(slug, "photos");
  const foot = path.join(dir, "footage"); mkdirSync(foot, { recursive: true });
  const outline = readJson(path.join(dir, "research/outline.json"), { scenes: [] });
  const name = (outline.pin?.name || t.topic).replace(/\(.*?\)/g, "").trim();
  // queries: topic-level first (they are the real place), then per scene
  const Q = [...(t.photoQueries || [name]), `${name} aerial`, `${name} satellite`, `${name} map`].map((q) => [q, 0]);
  for (const s of outline.scenes) for (const q of s.photoQueries || []) Q.push([q, s.n]);
  let names = []; try { names = placeNames(readFileSync(path.join(dir, "script.md"), "utf8")); } catch { }
  for (const q of names) Q.push([...q, true]);
  if (names.length) log("· places in the script: " + names.map((x) => x[0]).join(", "));
  const seen = new Map(); // title → { query, scene, named }
  for (const [q, scene, named] of Q) {
    let j = {};
    try { j = JSON.parse(curl(`https://api.wikimedia.org/core/v1/commons/search/page?q=${encodeURIComponent(q)}&limit=60`)); } catch (e) { log("· search failed:", q); continue; }
    let k = 0;
    for (const p of j.pages || []) if (/^File:.*\.(jpe?g|png|tiff?)$/i.test(p.title) && !SKIP.test(p.title) && !seen.has(p.title)) { seen.set(p.title, { query: q, scene, rank: k++, named }); if (named && k >= 20) break; }
    log(`· "${q}" → ${k} new`);
    await sleep(400);
  }
  // order: topic-level hits (scene 0) by rank, interleaved with scene hits so every scene gets photos
  const words = name.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
  // a photo must mention the place (title, description or categories): queue.json photoKeywords, else the place name + names in brackets of the topic.
  // photoExclude drops other places with the same name (Hashima city in Gifu, Takashima in Matsuura…); notices and 3D anaglyphs always go.
  const keys = (t.photoKeywords || [...words, ...((t.topic.match(/\(([^)]+)\)/) || [, ""])[1].toLowerCase().split(/\W+/).filter((w) => w.length > 3))]).map((w) => w.toLowerCase());
  const exclude = new RegExp([...(t.photoExclude || []), "corona", "covid", "コロナ", "休館", "休園", "anaglyph"].join("|"), "i");
  const aboutPlace = (txt) => keys.some((k) => txt.toLowerCase().includes(k)) && !exclude.test(txt);
  // a video about several places: a photo found for a scene may be about that scene's own place (its pin, else the names in its searches)
  const several = /\bcompilation\b/i.test(t.topic || "") || /^\s*\d+\s+\D*\bplaces\b/i.test(outline.title || "") || outline.scenes.some((s) => s.pin?.name);
  const COMMON = /^(aerial|view|satellite|lake|island|mount|north|south|east|west|cave|crater|lava|salt|snake|navy|patrol|rocky|natural|national|park|river|desert|volcano|museum|photo|great|nasa)$/i;
  const own = Object.fromEntries(outline.scenes.map((s) => [s.n, [...new Set((s.pin?.name ? s.pin.name.split(/\W+/) : (s.photoQueries || []).join(" ").match(/\b\p{Lu}[\p{L}']+/gu) || []).filter((w) => w.length > 3 && !COMMON.test(w)).map((w) => w.toLowerCase()))]]));
  const british = /United Kingdom|England|Scotland|Wales|Ireland/.test(JSON.stringify(outline.pin || ""));
  const fits = (txt, scene, name) => aboutPlace(txt) || (name && (british || !/geograph\.org\.uk/i.test(txt)) && !exclude.test(txt) && plain(txt).includes(plain(name))) || (several && scene > 0 && !exclude.test(txt) && (own[scene] || []).some((w) => txt.toLowerCase().includes(w)));
  const score = (title, m) => (m.named || words.some((w) => title.toLowerCase().includes(w)) ? 0 : 30) + m.rank + (m.scene ? 5 : 0);
  const list = [...seen].sort((a, b) => score(a[0], a[1]) - score(b[0], b[1])).slice(0, Math.round(MAX * 1.4));
  // download (fetch-commons logic), skipping non-free licences
  const credits = readJson(path.join(foot, "credits.json"), []), index = readJson(path.join(foot, "index.json"), []);
  let n = index.length;
  for (let k = 0; k < list.length && n < MAX; k += 40) {
    const part = list.slice(k, k + 40);
    let j;
    try { j = wikiApi({ action: "query", prop: "imageinfo", iiprop: "url|extmetadata|size", iiurlwidth: 1920, titles: part.map((p) => p[0]).join("|") }); } catch { continue; }
    const norm = Object.fromEntries((j.query.normalized || []).map((x) => [x.to, x.from]));
    for (const pg of Object.values(j.query.pages)) {
      if (n >= MAX) break;
      const from = norm[pg.title] || pg.title, meta = seen.get(from) || seen.get(pg.title);
      const ii = pg.imageinfo?.[0]; if (!ii || !meta) continue;
      if (index.some((x) => x.title === pg.title)) continue;
      const m = ii.extmetadata || {}, lic = strip(m.LicenseShortName?.value);
      if (!/CC|public domain|PD|no restrictions|CC0/i.test(lic) || /NC|ND/.test(lic)) continue;
      if ((ii.width || 0) < 900 || (ii.height || 0) < 500) continue; // too small for 1080p
      if (!fits(`${pg.title} ${strip(m.ImageDescription?.value)} ${strip(m.Categories?.value)}`, meta.scene, meta.named && meta.query)) continue; // another place with the same name, notices, …
      const id = `c${String(n + 1).padStart(3, "0")}`;
      const file = `${id}-${pg.title.replace(/^File:/, "").replace(/\.[^.]+$/, "").replace(/[^\w]+/g, "-").slice(0, 30).toLowerCase()}.jpg`;
      let src = ii.thumburl || ii.url;
      if (src.split("?")[0] === ii.url.split("?")[0]) { // originals return 429: ask for a 1280 px thumb
        const mm = ii.url.split("?")[0].match(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/(\w\/\w\w)\/([^/]+)$/);
        if (mm) src = `${mm[1]}/thumb/${mm[2]}/${mm[3]}/1280px-${mm[3]}${/\.(tiff?|png)$/i.test(mm[3]) ? ".jpg" : ""}`;
      }
      try { writeFileSync(path.join(foot, file), curl(src, { binary: true, tries: 3 })); } catch { log("✗ download failed:", pg.title); continue; }
      n++;
      const author = strip(m.Artist?.value).slice(0, 120) || "unknown";
      credits.push({ file, source: `commons:${pg.title}`, title: pg.title.replace(/^File:/, ""), author, license: lic, page: ii.descriptionurl });
      index.push({ id, file, title: pg.title.replace(/^File:/, ""), desc: strip(m.ImageDescription?.value).slice(0, 240), date: strip(m.DateTimeOriginal?.value).slice(0, 40), w: ii.width, h: ii.height, query: meta.query, scene: meta.scene, kind: "place" });
      await sleep(1200);
    }
    writeJson(path.join(foot, "credits.json"), credits); writeJson(path.join(foot, "index.json"), index);
    log(`✓ ${n} photos so far`);
  }
  // real video clips of the place (Commons; the PC adds stock clips before the scene plan); a fault here never stops a video
  try { await clips(slug, index, log); writeJson(path.join(foot, "index.json"), index); } catch (e) { log(`· video clips skipped: ${String(e.message).slice(0, 160)}`); }
  const sheets = makeSheets(slug, index);
  log(`photos done: ${index.length} free-licence photos · ${sheets} contact sheets in work/photos/`);
  if (index.length < 60) log("⚠ fewer than 60 photos: the real-place rule (≥50%) may be hard; add photoQueries in queue.json or NASA/archive images by hand");
  return { photos: index.length, sheets };
}

export function makeSheets(slug, index) {
  const dir = dirOf(slug), foot = path.join(dir, "footage");
  // contact sheets: 20 numbered thumbs per sheet
  const cs = path.join(dir, "work/photos"), tdir = path.join(cs, "t");
  rmSync(tdir, { recursive: true, force: true }); mkdirSync(tdir, { recursive: true });
  index.forEach((x, i) => spawnSync("ffmpeg", ["-v", "error", "-y", "-i", path.join(foot, x.file), "-vf", `scale=384:216:force_original_aspect_ratio=decrease,pad=384:216:(ow-iw)/2:(oh-ih)/2:color=0x14110c,drawtext=${font}text='${x.id}${x.clip ? " VIDEO" : ""}':x=6:y=6:fontsize=26:fontcolor=yellow:box=1:boxcolor=black@0.7`, "-frames:v", "1", path.join(tdir, `t-${String(i + 1).padStart(4, "0")}.jpg`)]));
  for (const f of readdirSync(cs).filter((f) => /^contact-\d+\.jpg$/.test(f))) rmSync(path.join(cs, f));
  contactSheets(cs, index.length);
  writeJson(path.join(cs, "contact.json"), index.map((x) => x.id)); // the order on the sheets, for the free-AI plan gate
  return readdirSync(cs).filter((f) => /^contact-\d+\.jpg$/.test(f)).length;
}

// numbered contact sheets: 20 thumbs (work/photos/t/t-NNNN.jpg, 384x216) per sheet, placed with xstack (the tile filter reorders/drops frames here)
export function contactSheets(cs, count) {
  const tdir = path.join(cs, "t");
  for (const f of readdirSync(cs).filter((f) => /^contact-d+.jpg$/.test(f))) rmSync(path.join(cs, f));
  const layout = Array.from({ length: 20 }, (_, i) => `${(i % 5) * 384}_${Math.floor(i / 5) * 216}`).join("|");
  for (let k = 0; k * 20 < count; k++) {
    const ins = [];
    for (let i = 0; i < 20; i++) { const n = k * 20 + i + 1; ins.push("-i", n <= count ? path.join(tdir, `t-${String(n).padStart(4, "0")}.jpg`) : "color=c=0x14110c:s=384x216"); if (n > count) ins.splice(ins.length - 2, 0, "-f", "lavfi"); }
    spawnSync("ffmpeg", ["-v", "error", "-y", ...ins, "-filter_complex", `xstack=inputs=20:layout=${layout}`, "-frames:v", "1", path.join(cs, `contact-${k + 1}.jpg`)]);
  }
}
