// Stage "delivery": full-quality render of every scene.
//   cloud/config.json renderIn "cloud" → bundle to the GitHub release, matrix job per scene + mix in the cloud, final mp4 + srt downloaded to output/ (also marks "mix" done)
//   renderIn "pc" → here (~5–8 min per scene); the PC must not sleep
import { ROOT, AUTO, run, bash, logTo, dirOf, readJson, setStage } from "../lib.mjs";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
export default async function delivery(slug) {
  const log = logTo(slug, "delivery");
  const cfg = readJson(path.join(AUTO, "cloud/config.json"), {});
  if (cfg.renderIn === "cloud") {
    const { render, waitRender } = await import("../cloud.mjs");
    const { musicBed } = await import("./music-bed.mjs");
    musicBed(slug);
    render(slug, "delivery");
    log("cloud render started; waiting (usually 40–70 min)…");
    const url = await waitRender(slug);
    log("cloud render done: " + url);
    if (!existsSync(path.join(ROOT, "output/strange-earth", `${slug}.mp4`))) throw new Error("final mp4 was not downloaded");
    setStage(slug, "mix", { status: "done", note: "mixed in the cloud (-14 LUFS, no watermark)", result: { file: `output/strange-earth/${slug}.mp4` } });
    return { where: "cloud", run: url };
  }
  log(run(bash, [path.join(ROOT, "scripts/render-scenes.sh"), `strange-earth/${slug}`, "delivery"]).slice(-3000));
  const dir = path.join(dirOf(slug), "work/delivery");
  const scenes = readdirSync(path.join(ROOT, "graphics/compositions", slug)).filter((f) => /^scene-\d\d\.html$/.test(f)).map((f) => f.slice(6, 8));
  const missing = scenes.filter((n) => !existsSync(path.join(dir, `scene-${n}.mp4`)));
  if (missing.length) throw new Error(`scene(s) ${missing.join(" ")} did not render; re-run delivery or: bash scripts/render-scenes.sh strange-earth/${slug} delivery ${missing.join(" ")}`);
  return { where: "pc", scenes: scenes.length };
}
