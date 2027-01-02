// Strange Earth Auto: projects/strange-earth/<slug>/edit.json → graphics/compositions/<slug>/scene-NN.html (generic version of death-road/scenes.mjs)
// usage: node projects/strange-earth-auto/build-scenes.mjs <slug> [NN ...]
//
// edit.json (written by Claude, or by stages/plan.mjs as a free fallback):
// { "pin": { "name": "HASHIMA ISLAND", "sub": "NAGASAKI · JAPAN", "coords": "32.63° N · 129.74° E", "lat": 32.63, "lon": 129.74 },
//   "scenes": { "01": [ beat, ... ] },              beat = { t: scene seconds (on a sentence cue from vo/plan.json), s: shot, ...items }
//   "music": [["night-vigil", "01"], ...],          section beds (music/strange-earth/<name>.mp3) from that scene on
//   "thumbs": [ { img: "c012", l1, l2, pos, zoom, size, ring, arrow, tag }, x3 ] }
// shots: "ph:cNNN" photo (footage/cNNN-*.jpg) · "g:globe" (globe zoom to the pin) · "g:soil" / "g:paper" (pages for numbers, timelines)
// items on a beat: quote: { text, by } (big centred quote, on g:paper) · note: "TEXT" · num: { big: '<span class="num">5,000</span>', unit, to } · big: { text, sub, color } · pin: true · chapter: "TITLE"
//                  timeline: [[label, text], ...] (on g:paper) · cam: [{scale,x,y},{...}] · pos: "50% 10%" (portrait crop) · tr: "fade"|"cut"
// Photo kinds come from footage/index.json: "place" (the real place, any year) · "context" (related, not the place) · "ai" (AI reconstruction, tagged on screen).
import { writeFileSync, mkdirSync, readFileSync, existsSync, copyFileSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { ROOT, dirOf, readJson } from "./lib.mjs";
import { moodShots } from "./stages/moods-core.mjs";

export function buildScenes(slug, only = []) {
  const proj = dirOf(slug);
  const assets = path.join(ROOT, "graphics/assets", slug), out = path.join(ROOT, "graphics/compositions", slug);
  for (const d of [out, path.join(assets, "photo")]) mkdirSync(d, { recursive: true });
  const plan = readJson(path.join(proj, "vo/plan.json"));
  const edit = readJson(path.join(proj, "edit.json"));
  // the counting animation rounds to whole numbers: "8.4 billion" must stand still, not end on 8
  for (const b of Object.values(edit.scenes || {}).flat()) if (b.num && b.num.to !== undefined && !Number.isInteger(+b.num.to)) delete b.num.to;
  if (!plan || !edit) throw new Error("needs vo/plan.json and edit.json");
  const index = readJson(path.join(proj, "footage/index.json"), []);
  const credits = readJson(path.join(proj, "footage/credits.json"), []);
  const script = readFileSync(path.join(proj, "script.md"), "utf8");
  const titles = {}; for (const m of script.matchAll(/^##\s+Scene\s+(\d+)\s*:\s*(.+)$/gm)) titles[String(m[1]).padStart(2, "0")] = m[2].trim().toUpperCase();
  const last = Object.keys(plan).sort().at(-1);

  const media = {}, fileOf = {};
  for (const f of readdirSync(path.join(proj, "footage"))) {
    const m = f.match(/^((c\d{3}|v\d{2}).*)\.(jpe?g|png)$/i); if (!m) continue;
    const dst = path.join(assets, "photo", f);
    if (!existsSync(dst)) copyFileSync(path.join(proj, "footage", f), dst);
    media[m[2]] = "photo/" + f; fileOf[m[2]] = f;
  }
  const clipOf = (id) => { const x = index.find((x) => x.id === id && x.clip); return x && existsSync(path.join(proj, "footage", x.clip)) ? x : null; };
  const kindOf = (id) => { const x = index.find((x) => x.id === id) || {}; return x.stock ? "context" : x.kind || "place"; }; // stock footage never counts as the real place
  const credit = (id) => {
    const c = credits.find((c) => c.file === fileOf[id]); if (!c) return null;
    const a = c.author.replace(/^(Image|Photo) (by|created by) /i, "").replace(/,? using .*/i, "").replace(/\s*\(.*?\)\s*/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
    return `${a} · ${c.license}`.toUpperCase();
  };
  const q = JSON.stringify;
  const I = (js, x, y, w, at = 0.3, anim = "pop", extra = {}) => ({ js, x, y, w, at, anim, ...extra });
  const mainPin = edit.pin || {}, pins = edit.pins || {}; // pins["07"]: the place of that scene when the video visits several places
  const CAMS = [[{ scale: 1.03 }, { scale: 1.13 }], [{ scale: 1.12, x: 40 }, { scale: 1.12, x: -40 }], [{ scale: 1.14 }, { scale: 1.04 }], [{ scale: 1.12, x: -40 }, { scale: 1.12, x: 40 }], [{ scale: 1.05, y: 20 }, { scale: 1.13, y: -20 }]];
  const clampCam = (cam) => cam.map((c) => { const s = c.scale || 1, mx = 960 * (s - 1) - 4, my = 540 * (s - 1) - 4; return { ...c, x: Math.max(-mx, Math.min(mx, c.x || 0)), y: Math.max(-my, Math.min(my, c.y || 0)) }; });
  const SHADE = '<div style="position:absolute;inset:0;background:linear-gradient(0deg,rgba(20,17,12,.55),rgba(20,17,12,0) 38%),linear-gradient(180deg,rgba(20,17,12,.35),rgba(20,17,12,0) 25%)"></div>';
  const stats = { place: 0, map: 0, own: 0, context: 0, ai: 0, clips: 0, moods: 0, warn: [], used: new Set() };
  let camI = 0;

  function build(n) {
    const pin = pins[n] || mainPin, beats = edit.scenes[n] || [], total = plan[n].sceneSeconds, shots = [];
    if (!beats.length) { stats.warn.push(`${n}: no beats`); return { total, shots: [{ d: total, fill: "#14110c", items: [] }] }; }
    beats.forEach((b, i) => {
      const end = i < beats.length - 1 ? beats[i + 1].t : total, d = +(end - b.t).toFixed(2);
      if (d < 1.5) stats.warn.push(`${n}@${b.t}: very short shot ${d}s`);
      if (d > 8.5) stats.warn.push(`${n}@${b.t}: long shot ${d}s`);
      const [k, id] = b.s.split(":");
      const prevG = i > 0 && beats[i - 1].s.startsWith("g:");
      const s = { d, tr: i === 0 ? "cut" : b.tr || (k === "g" || prevG ? "fade" : "cut"), items: [] };
      const extra = [];
      if (k === "g") {
        s.fill = "#14110c";
        if (id === "globe") { s.overJs = `SEW.globe(${q({ lon0: pin.lon, lat0: pin.lat, pins: [{ lon: pin.lon, lat: pin.lat, label: pin.name, big: true }] })})`; s.cam = b.cam || [{ scale: 1 }, { scale: 2.4 }]; stats.map += d; }
        else if (id === "paper" || id === "soil") { s.overJs = `SE.${id}({})`; s.cam = b.cam || [{ scale: 1 }, { scale: 1.04 }]; stats.own += d; }
        else { stats.warn.push(`${n}: unknown graphic ${id}`); s.overJs = "SE.soil({})"; stats.own += d; }
      } else {
        if (!media[id]) stats.warn.push(`${n}: missing photo ${id}`);
        stats.used.add(id);
        s.img = media[id] || "photo/missing.jpg";
        if (b.pos) s.imgPos = b.pos;
        s.over = SHADE;
        s.cam = clampCam(b.cam || CAMS[camI++ % CAMS.length]);
        const v = clipOf(id); // a video clip moves by itself; a shot longer than the clip shows its still
        if (v && d + 0.45 <= v.dur) { mkdirSync(path.join(assets, "clips"), { recursive: true }); const to = path.join(assets, "clips", v.clip); if (!existsSync(to)) copyFileSync(path.join(proj, "footage", v.clip), to);
          delete s.img; delete s.imgPos; s.video = { src: v.clip, start: 0, zoom: [1, 1.03] }; s.over = ""; s.cam = [{ scale: 1 }, { scale: 1 }]; stats.clips++; }
        else if (v) stats.warn.push(`${id}: shot of ${d}s is longer than the clip (${v.dur}s), its still is shown`);
        const kind = kindOf(id);
        stats[kind] = (stats[kind] || 0) + d;
        if (kind === "ai") extra.push(I(`SE.recon()`, 1560, 40, null, 0.2, "fade"));
        else { const c = credit(id); if (c) extra.push(I(`SE.credit(${q(c)})`, Math.max(40, 1880 - 12 * c.length), 40, null, 0.4, "fade")); }
      }
      if (b.chapter || (i === 0 && n !== "01" && n !== last && b.chapter !== false)) extra.push(I(`SE.chapter(${+n - 1}, ${q(b.chapter || titles[n] || "")})`, 100, 80, null, 0.3, "left", { dx: 200, out: Math.min(4.4, d - 0.3) }));
      if (b.pin) extra.push(I(`SE.pin(${q(pin.name)}, ${q(pin.sub)}, ${q(pin.coords)}, {})`, 100, 90, null, 0.4, "left", { dx: 160, dur: 0.7 }));
      // a free AI sometimes writes a number card as big:{span,unit,to}: make it a proper number, never show "undefined"
      if (b.big && !b.big.text) { if (!b.num && b.big.to !== undefined) b.num = { big: '<span class="num">0</span>', unit: b.big.unit, to: +b.big.to }; else stats.warn.push(`${n}@${b.t}: number card without text left out`); delete b.big; }
      if (b.num && !b.num.big) { if (b.num.to !== undefined) b.num.big = '<span class="num">0</span>'; else { stats.warn.push(`${n}@${b.t}: number card without a number left out`); delete b.num; } }
      if (b.quote && !b.quote.text) delete b.quote;
      if (b.big && b.big.unit && !b.big.sub) b.big.sub = b.big.unit; // the words under the number, or the viewer sees a bare "2,500"
      if (b.num) extra.push(I(`SE.num(${q(b.num.big)}, ${q(b.num.unit || "")}, ${q({ size: b.num.size })})`, 0, 300, 1920, 0.3, "up", b.num.to !== undefined ? { count: { to: b.num.to, dur: 1.4, fmt: "(n)=>Math.round(n).toLocaleString('en-US')" } } : {}));
      if (b.big) extra.push(I(q(`<div style="text-align:center;font-family:Bebas Neue;font-size:200px;line-height:.9;color:${b.big.color || "#ffc928"}">${b.big.text}</div>${b.big.sub ? `<div style="text-align:center;font-family:DM Sans;font-weight:700;font-size:48px;color:#e6d6b2;margin-top:20px">${b.big.sub}</div>` : ""}`), 0, 330, 1920, 0.3, "pop"));
      if (b.quote) extra.push(I(q(`<div style="text-align:center;font-family:DM Sans;font-weight:700;font-size:62px;line-height:1.25;color:#3a2c1a">${b.quote.text}</div>${b.quote.by ? `<div style="text-align:center;font-family:DM Mono;font-size:34px;letter-spacing:.08em;color:#8a5a1a;margin-top:34px">${b.quote.by}</div>` : ""}`), 260, 300, 1400, 0.3, "up"));
      if (b.timeline) extra.push(I(`SE.timeline(${q(b.timeline)}, ${q({ hi: b.hi })})`, 210, 400, 1500, 0.3, "up"));
      if (b.note) extra.push(I(`SE.note(${q(b.note)}, ${q({ size: b.note.length > 38 ? 32 : undefined })})`, 100, 850, null, b.noteAt ?? 0.6, "up"));
      if (n === last && i === beats.length - 1) extra.push(I(`SE.emblem({size:420, bg:false})`, 750, 120, 420, 0.2, "pop"), I(`SE.badge({size:1.3})`, 780, 640, null, 0.8, "up"));
      s.items = extra.map((it) => ({ ...it, ...(it.out !== undefined ? { out: Math.min(it.out, d - 0.3) } : {}) }));
      shots.push(s);
    });
    stats.moods += moodShots(shots, beats);
    const sum = +shots.reduce((a, s) => a + s.d, 0).toFixed(2);
    if (Math.abs(sum - total) > 0.05) stats.warn.push(`${n}: shots ${sum}s vs voice ${total}s`);
    return { total, shots };
  }
  const shotJs = (s) => {
    const { overJs, items, ...rest } = s;
    let o = JSON.stringify(rest).slice(0, -1) + (overJs ? `,"over":${overJs}` : "");
    const its = items.map(({ js, ...it }) => {
      let r = `{"html":${js},${JSON.stringify(it).slice(1)}`;
      if (it.count && it.count.fmt) r = r.split(JSON.stringify(it.count.fmt)).join(it.count.fmt);
      return r;
    });
    return `${o},"items":[${its.join(",")}]}`;
  };
  const html = (n, { total, shots }) => `<!doctype html>
<!-- Strange Earth: ${slug}, scene ${n}. Generated by projects/strange-earth-auto/build-scenes.mjs from projects/strange-earth/${slug}/edit.json (edit there, then re-run). -->
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@500;700&family=DM+Mono:wght@400;500&display=block" rel="stylesheet" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <script src="../../assets/explainer/kit.js"></script>
    <script src="../../assets/strange-earth/se.js"></script>
    <script src="../../assets/strange-earth/world.js"></script>
    <style>* { margin: 0; padding: 0; box-sizing: border-box; } html, body { width: 1920px; height: 1080px; overflow: hidden; background: #000; }
      #scene-${n} { position: relative; width: 1920px; height: 1080px; overflow: hidden; background: #14110c; }</style>
  </head>
  <body>
    <div id="scene-${n}" data-composition-id="scene-${n}" data-video="${slug}" data-start="0" data-duration="${total}" data-width="1920" data-height="1080" data-fps="30"></div>
    <script>
      document.head.insertAdjacentHTML("beforeend", "<style>" + SE.gradeCSS("scene-${n}") + "</style>");
KIT.scene("scene-${n}", [
${shots.map(shotJs).join(",\n")}
], { fadeOut: ${n === last} });
    </script>
  </body>
</html>
`;
  if (!only.length && Object.keys(plan).length) for (const f of readdirSync(out)) if (/^scene-\d\d\.html$/.test(f) && !plan[f.slice(6, 8)]) rmSync(path.join(out, f)); // scenes no longer in the plan: else they are rendered after the ending
  for (const n of Object.keys(plan).sort()) {
    const b = build(n);
    if (only.length && !only.includes(n)) continue;
    const file = path.join(out, `scene-${n}.html`), text = html(n, b);
    if (!existsSync(file) || readFileSync(file, "utf8") !== text) writeFileSync(file, text); // unchanged scenes keep their date, so renders are not redone
  }
  const all = stats.place + stats.map + stats.own + stats.context + stats.ai;
  const realPct = Math.round((100 * (stats.place + stats.map)) / all), aiPct = Math.round((100 * stats.ai) / all);
  // channel rule gates
  if (realPct < 50) stats.warn.push(`REAL PLACE ONLY ${realPct}% (rule: at least 50%)`);
  if (aiPct > 25) stats.warn.push(`AI ${aiPct}% (keep AI to what no camera can show)`);
  const summary = `real place ${realPct}% (photos ${stats.place.toFixed(0)}s + maps ${stats.map.toFixed(0)}s) · context ${stats.context.toFixed(0)}s · own graphics ${stats.own.toFixed(0)}s · AI ${aiPct}% · ${stats.used.size} photos used${stats.clips ? ` · ${stats.clips} video clips` : ""}${stats.moods ? ` · ${stats.moods} mood shots` : ""}`;
  return { summary, realPct, aiPct, warn: stats.warn, used: [...stats.used] };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const [slug, ...only] = process.argv.slice(2);
  const r = buildScenes(slug, only);
  console.log(r.summary); if (r.warn.length) console.log("⚠ " + r.warn.join("\n⚠ "));
}
