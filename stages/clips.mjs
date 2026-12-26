// Video clips for one Strange Earth video: stage "photos" (cloud, Commons only) and the PC right before the scene plan (adds the stock clips).
// Commons clips can be the real place; stock clips are always "context" and never count for the real-place rule.
import path from "node:path";
import { ROOT, dirOf, readJson, writeJson, curl, topicOf } from "../lib.mjs";
import { addClips, needsClips, queriesOf } from "./clips-core.mjs";
export async function clips(slug, index, log) {
  const dir = dirOf(slug), outline = readJson(path.join(dir, "research/outline.json"), { scenes: [] }), t = topicOf(slug) || {};
  const name = (outline.pin?.name || t.topic || "").replace(/\(.*?\)/g, "").trim();
  return addClips({ root: ROOT, dir, queries: [...(name ? [[name, 1]] : []), ...queriesOf(outline.scenes, t.topic)], index, curl, log, kinds: { real: "place", stock: "context" }, max: 26, maxStock: 14 });
}
// PC, right before the scene plan: a cloud run searched without the stock keys, or the pictures are older than the clips → add clips now
export async function beforePlan(slug, log = console.log) {
  const dir = dirOf(slug), f = path.join(dir, "footage/index.json"), index = readJson(f, []);
  if (!needsClips(ROOT, dir)) return 0;
  const n = await clips(slug, index, log);
  if (n) { writeJson(f, index); (await import("./photos.mjs")).makeSheets(slug, index); }
  return n;
}
