// Stage "plan" (free fallback): a rough edit.json from vo/plan.json cues + footage/index.json, so a draft can render without Claude.
// Normally the Claude task writes edit.json by looking at the contact sheets (photo per sentence, numbers, kinds). This fallback
// only spreads the scene's own search hits over its sentences; it is marked "auto" and the dashboard asks for a Claude review.
import path from "node:path";
import { dirOf, readJson, writeJson, logTo } from "../lib.mjs";

export function autoPlan(slug) {
  const dir = dirOf(slug);
  const plan = readJson(path.join(dir, "vo/plan.json")), index = readJson(path.join(dir, "footage/index.json"), []);
  const outline = readJson(path.join(dir, "research/outline.json"), {});
  const p = outline.pin || {};
  const fmt = (v, pos, neg) => `${Math.abs(v).toFixed(2)}° ${v >= 0 ? pos : neg}`;
  const pin = { name: (p.name || slug).toUpperCase(), sub: (p.country || "").toUpperCase(), coords: p.lat != null ? `${fmt(p.lat, "N", "S")} · ${fmt(p.lon, "E", "W")}` : "", lat: p.lat || 0, lon: p.lon || 0 };
  const usable = index.filter((x) => x.kind !== "ai");
  const used = new Map();
  const pick = (scene) => {
    // the scene's own hits first, then topic-level hits, least-used first
    const pool = [...usable.filter((x) => x.scene === scene), ...usable.filter((x) => x.scene === 0), ...usable];
    pool.sort((a, b) => (used.get(a.id) || 0) - (used.get(b.id) || 0));
    const x = pool[0]; used.set(x.id, (used.get(x.id) || 0) + 1); return x;
  };
  const scenes = {};
  for (const n of Object.keys(plan).sort()) {
    const { cues, sceneSeconds } = plan[n], beats = [];
    let lastT = -99, nums = 0;
    const starts = [0, ...cues.map((c) => +c[0].toFixed(2))];
    starts.forEach((t, i) => {
      if (t - lastT < 3.8 || sceneSeconds - t < 2.5) return;
      const text = (cues.find((c) => +c[0].toFixed(2) === t) || [, ""])[1];
      const num = text.match(/\b(\d{1,3}(?:,\d{3})+|\d{3,})\s+([a-z]+(?:\s+[a-z]+)?)/i);
      if (num && nums < 2 && !/^(1[5-9]|20)\d\d$/.test(num[1])) { // a count, not a year
        nums++; beats.push({ t, s: "g:soil", num: { big: `<span class="num">${num[1]}</span>`, unit: num[2], to: +num[1].replace(/,/g, "") } });
      } else beats.push({ t, s: `ph:${pick(+n).id}` });
      lastT = t;
    });
    if (n === "01" && beats.length > 3) { beats[2] = { t: beats[2].t, s: "g:globe" }; beats[3].pin = true; }
    scenes[n] = beats;
  }
  return { auto: true, pin, scenes, music: [], thumbs: [] };
}

export default async function planStage(slug) {
  const log = logTo(slug, "plan");
  const edit = autoPlan(slug);
  writeJson(path.join(dirOf(slug), "edit.json"), edit);
  const shots = Object.values(edit.scenes).reduce((a, b) => a + b.length, 0);
  log(`auto plan: ${shots} shots in ${Object.keys(edit.scenes).length} scenes (free fallback; Claude should check photo ↔ sentence fit)`);
  return { shots, auto: true };
}
