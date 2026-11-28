// Strange Earth Auto: shared helpers (paths, per-video state, curl, OmniRoute chat, child processes).
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from "node:fs";
import { spawnSync, spawn } from "node:child_process";
import path from "node:path";

export const AUTO = import.meta.dirname;
export const ROOT = path.resolve(AUTO, "../..");
export const CH = "strange-earth";
export const PROJ = path.join(ROOT, "projects", CH);
export const OUT = path.join(ROOT, "output", CH);
export const dirOf = (slug) => path.join(PROJ, slug);
export const rel = (p) => path.relative(ROOT, p).split(path.sep).join("/");
export const readJson = (f, d = null) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : d);
export const writeJson = (f, o) => { mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, JSON.stringify(o, null, 1)); };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- stages (order = pipeline)
// who: auto = the runner does it (PC or cloud) · claude = Claude task (photo picks, fact check) · user = approval gate on the dashboard
export const STAGES = [
  { id: "research", who: "auto", label: "Research" },
  { id: "script", who: "auto", label: "Script draft" },
  { id: "factcheck", who: "claude", label: "Fact check" },
  { id: "approve_script", who: "user", label: "Approve script" },
  { id: "voice", who: "auto", label: "Voice (ai33 Adam)" },
  { id: "photos", who: "auto", label: "Photos (Wikimedia)" },
  { id: "plan", who: "claude", label: "Scene plan" },
  { id: "draft", who: "auto", label: "Draft render" },
  { id: "approve_draft", who: "user", label: "Approve draft" },
  { id: "delivery", who: "auto", label: "Delivery render" },
  { id: "mix", who: "auto", label: "Mix (-14 LUFS)" },
  { id: "finish", who: "auto", label: "Description + thumbnails" },
];

export const queueFile = path.join(AUTO, "queue.json");
export const stateFile = (slug) => path.join(dirOf(slug), "auto.json");
export function loadState(slug) {
  const s = readJson(stateFile(slug), null) || { slug, stages: {}, log: [] };
  for (const st of STAGES) s.stages[st.id] ||= { status: "todo" };
  return s;
}
export function saveState(s) { s.updated = new Date().toISOString(); writeJson(stateFile(s.slug), s); }
export function setStage(slug, id, patch) {
  const s = loadState(slug);
  s.stages[id] = { ...s.stages[id], ...patch, at: new Date().toISOString() };
  if (patch.note) s.log.push({ at: s.stages[id].at, stage: id, note: patch.note });
  saveState(s);
  return s;
}
export function topicOf(slug) { return (readJson(queueFile, { topics: [] }).topics || []).find((t) => t.slug === slug); }

// ---------------------------------------------------------------- processes
export function run(cmd, args, opt = {}) {
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28, shell: process.platform === "win32" && /^(npm|npx)$/.test(cmd), ...opt });
  if (r.status !== 0 && !opt.allowFail) throw new Error(`${cmd} ${args.slice(0, 3).join(" ")} failed: ${(r.stderr || r.stdout || "").slice(-1500)}`);
  return r.stdout || "";
}
export const bash = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "bash";

// curl (Node fetch times out on this PC's network)
export function curl(url, { tries = 4, binary = false, ua = "StrangeEarthDocTool/1.0 (educational documentary)" } = {}) {
  for (let i = 0; i < tries; i++) {
    const r = spawnSync("curl", ["-s", "-L", "-m", "90", "-A", ua, "-w", "\n%{http_code}", url], { maxBuffer: 1 << 28 });
    const buf = r.stdout || Buffer.alloc(0), cut = buf.lastIndexOf(10), code = +buf.subarray(cut + 1).toString();
    if (code === 200) return binary ? buf.subarray(0, cut) : buf.subarray(0, cut).toString();
    spawnSync(process.execPath, ["-e", `setTimeout(()=>{},${(code === 429 ? 6000 : 2000) * (i + 1)})`]);
  }
  throw new Error("curl failed " + url.slice(0, 140));
}
export const wikiApi = (params) => JSON.parse(curl("https://en.wikipedia.org/w/api.php?format=json&" + new URLSearchParams(params)));

// OmniRoute chat (free providers with fallback); retries + a model ladder for long outputs
export async function ask(prompt, { system, model, tries = 4, json = false, maxTokens = 6000 } = {}) {
  const { chat } = await import(new URL("../../scripts/llm.mjs", import.meta.url));
  const models = [model, "auto/best-chat", "auto/pro-chat", "auto/chat"].filter(Boolean);
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const t = await chat(prompt, { system, model: models[i % models.length], json, maxTokens, timeoutMs: 150000 });
      if (t && t.trim().length > 20) return t; last = new Error("empty answer");
    }
    catch (e) { last = e; await sleep(4000 * (i + 1)); }
  }
  throw last;
}

export function logTo(slug, stage) {
  const f = path.join(dirOf(slug), "work", `auto-${stage}.log`);
  mkdirSync(path.dirname(f), { recursive: true });
  return (...a) => { const line = a.join(" "); console.log(line); appendFileSync(f, line + "\n"); };
}
export { spawn };
