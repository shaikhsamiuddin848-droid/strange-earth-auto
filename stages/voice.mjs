// Stage "voice": paid ai33 ElevenLabs "Adam" (profile.json voice) through `npm run explainer -- voice` → vo/sNN.mp3 + .srt + vo/plan.json (~15k ai33 credits)
import { run, logTo } from "../lib.mjs";
export default async function voice(slug) {
  const log = logTo(slug, "voice");
  run("node", ["scripts/explainer.mjs", "new", `strange-earth/${slug}`]);
  const out = run("node", ["scripts/explainer.mjs", "voice", `strange-earth/${slug}`]);
  log(out);
  const credits = +(out.match(/ai33: (\d+) credits used/) || [, 0])[1];
  const secs = [...out.matchAll(/scene \d+: ([\d.]+)s/g)].reduce((a, m) => a + +m[1], 0);
  return { credits, minutes: +(secs / 60).toFixed(1) };
}
