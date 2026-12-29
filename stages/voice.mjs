// Stage "voice": paid ai33 ElevenLabs "Adam" (profile.json voice) through `npm run explainer -- voice` → vo/sNN.mp3 + .srt + vo/plan.json (~15k ai33 credits)
import { run, logTo, ROOT } from "../lib.mjs";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
export default async function voice(slug) {
  const log = logTo(slug, "voice");
  const envFile = path.join(ROOT, ".env");
  const free = JSON.parse(readFileSync(path.join(ROOT, "channels/strange-earth/profile.json"), "utf8")).voice?.engine === "edge-tts";
  if (free && process.env.GITHUB_ACTIONS === "true") throw new Error("this channel's free voice is made on the PC (AI33_API_KEY is missing for the same reason): keep the PC on, the PC worker does it");
  if (!free && (!existsSync(envFile) || !/^AI33_API_KEY=\S+/m.test(readFileSync(envFile, "utf8"))))
    throw new Error("AI33_API_KEY is missing: add it on GitHub → strange-earth-auto → Settings → Secrets and variables → Actions → New repository secret (name AI33_API_KEY, value from the .env file on the PC), then press Run next automatic step");
  run("node", ["scripts/explainer.mjs", "new", `strange-earth/${slug}`]);
  const out = run("node", ["scripts/explainer.mjs", "voice", `strange-earth/${slug}`]);
  log(out);
  const credits = +(out.match(/ai33: (\d+) credits used/) || [, 0])[1];
  const secs = [...out.matchAll(/scene \d+: ([\d.]+)s/g)].reduce((a, m) => a + +m[1], 0);
  return { credits, minutes: +(secs / 60).toFixed(1) };
}
