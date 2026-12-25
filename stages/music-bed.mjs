// Section music bed timed to vo/plan.json (Kevin MacLeod CC BY set in music/strange-earth/), same as death-road/work/music-bed.mjs but read from edit.json "music"
import { spawnSync } from "node:child_process";
import path from "node:path";
import { ROOT, dirOf, readJson } from "../lib.mjs";
import { moodSound } from "./moods-core.mjs";
// the music + the sound effects of the story's moods (work/fx-bed.mp3, picked up by scripts/mix-explainer.mjs); a fault in the effects never stops a video
export function musicBed(slug) {
  const bed = plainBed(slug), proj = dirOf(slug), outline = readJson(path.join(proj, "research/outline.json"), {});
  try { const r = moodSound({ proj, plan: readJson(path.join(proj, "vo/plan.json")), edit: readJson(path.join(proj, "edit.json"), {}), chapters: outline.chapters || {}, bed }); if (r) console.log(`sound: ${r.cues} effects, ${r.music} music moves`); }
  catch (e) { console.log("· sound effects skipped: " + String(e.message).slice(0, 200)); }
  return bed;
}
function plainBed(slug) {
  const proj = dirOf(slug), plan = readJson(path.join(proj, "vo/plan.json")), edit = readJson(path.join(proj, "edit.json"), {});
  const keys = Object.keys(plan).sort(), start = {}; let acc = 0;
  for (const n of keys) { start[n] = acc; acc += plan[n].sceneSeconds; }
  const total = acc, X = 3;
  // default moods: danger open → wonder → history → danger → ending
  const S = (edit.music && edit.music.length ? edit.music : [["night-vigil", "01"], ["floating-cities", "02"], ["echoes-of-time", keys[2]], ["night-vigil", keys[Math.floor(keys.length / 2)]], ["echoes-of-time", keys.at(-4)], ["lost-time", keys.at(-2)]])
    .filter(([, n], i, a) => start[n] !== undefined && a.findIndex((x) => x[1] === n) === i).sort((a, b) => start[a[1]] - start[b[1]]);
  const ins = [], parts = [];
  S.forEach(([trk, n], i) => {
    const e = i < S.length - 1 ? start[S[i + 1][1]] : total, len = e - start[n] + (i < S.length - 1 ? X : 0);
    ins.push("-stream_loop", "-1", "-i", path.join(ROOT, "music/strange-earth", `${trk}.mp3`));
    parts.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-16:TP=-2,atrim=0:${len.toFixed(3)},asetpts=PTS-STARTPTS[s${i}]`);
  });
  let chain = "[s0]";
  for (let i = 1; i < S.length; i++) { parts.push(`${chain}[s${i}]acrossfade=d=${X}:c1=tri:c2=tri[x${i}]`); chain = `[x${i}]`; }
  parts.push(`${chain}atrim=0:${total.toFixed(3)}[out]`);
  const out = path.join(proj, "work/music-bed.mp3");
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", ...ins, "-filter_complex", parts.join(";"), "-map", "[out]", "-c:a", "libmp3lame", "-b:a", "192k", out], { encoding: "utf8" });
  if (r.status) throw new Error("music bed: " + r.stderr.slice(-800));
  return out;
}
