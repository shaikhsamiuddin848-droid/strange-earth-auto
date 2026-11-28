// Stage "mix": section music bed (Kevin MacLeod set, edit.json "music") + voice, -14 LUFS, captions, NO watermark → output/strange-earth/<slug>.mp4 + .srt
import { run, logTo, dirOf, rel } from "../lib.mjs";
import { musicBed } from "./music-bed.mjs";
import path from "node:path";
export default async function mix(slug) {
  const log = logTo(slug, "mix");
  const bed = musicBed(slug);
  const out = run("node", ["scripts/mix-explainer.mjs", `strange-earth/${slug}`, rel(path.join(dirOf(slug), "work/delivery")), "--no-watermark", "--music", rel(bed), "--out", `output/strange-earth/${slug}.mp4`]);
  log(out.slice(-3000));
  const lufs = +(out.match(/(-?\d+(\.\d+)?) LUFS/) || [, NaN])[1];
  return { lufs, file: `output/strange-earth/${slug}.mp4` };
}
