// Strange Earth Auto: runner + local dashboard.
//   node projects/strange-earth-auto/studio.mjs serve [--port 8787]       dashboard at http://localhost:8787
//   node projects/strange-earth-auto/studio.mjs run <stage> <slug>        run one stage (research | script | voice | photos | plan | draft | delivery | mix | finish)
//   node projects/strange-earth-auto/studio.mjs next <slug>               run automatic stages until the next gate (Claude check or your approval)
//   node projects/strange-earth-auto/studio.mjs approve <slug> <approve_script|approve_draft|factcheck|plan> ["note"]
//   node projects/strange-earth-auto/studio.mjs reject <slug> <gate> "what to change"
//   node projects/strange-earth-auto/studio.mjs status [slug]
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, createReadStream, readdirSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { ROOT, AUTO, PROJ, OUT, STAGES, loadState, setStage, saveState, readJson, writeJson, queueFile, dirOf, rel } from "./lib.mjs";

const AUTO_STAGES = ["research", "script", "voice", "photos", "draft", "delivery", "mix", "finish"];
const RUNNABLE = [...AUTO_STAGES, "plan"]; // plan = free auto-plan fallback; normally Claude writes edit.json

async function runStage(stage, slug) {
  if (!RUNNABLE.includes(stage)) throw new Error(`unknown stage ${stage}`);
  const st = loadState(slug);
  // gates: never voice before the script is approved, never deliver before the draft is approved
  if (["voice", "plan", "draft"].includes(stage) && st.stages.approve_script.status !== "done") throw new Error("approve the script first");
  if (stage === "photos" && st.stages.factcheck.status !== "done") throw new Error("photos start after the Claude fact check"); // free, so it may run while the script waits for you
  if (["delivery", "mix", "finish"].includes(stage) && st.stages.approve_draft.status !== "done") throw new Error("approve the draft first");
  // the free-LLM stages need the local OmniRoute gateway: start it if it is down (the PC may have rebooted)
  if (["research", "script"].includes(stage) && process.env.SE_CLOUD !== "1") {
    const { isUp } = await import(new URL("../../scripts/llm.mjs", import.meta.url));
    if (!(await isUp())) { console.log("· OmniRoute is down, starting it"); spawnSync(process.execPath, [path.join(ROOT, "scripts/llm.mjs"), "start"], { cwd: ROOT, stdio: "ignore", timeout: 120000 }); }
    if (!(await isUp())) throw new Error("OmniRoute (free AI gateway) is not running and did not start: run npm run llm -- start on the PC");
  }
  setStage(slug, stage, { status: "running", error: null, started: new Date().toISOString() });
  const t0 = Date.now();
  try {
    const mod = await import(`./stages/${stage}.mjs`);
    const res = await mod.default(slug);
    const after = { status: "done", result: res || null, seconds: Math.round((Date.now() - t0) / 1000) };
    if (stage === "plan") after.status = "waiting", after.note = "auto plan written; Claude should review edit.json";
    setStage(slug, stage, after);
    // the next gate opens
    const next = { script: "factcheck", photos: "plan", draft: "approve_draft" }[stage];
    if (next) setStage(slug, next, { status: "waiting" });
    return res;
  } catch (e) {
    setStage(slug, stage, { status: "failed", error: String(e.message || e).slice(0, 2000) });
    throw e;
  }
}

async function next(slug) {
  for (;;) {
    const st = loadState(slug);
    const s = STAGES.find((x) => st.stages[x.id].status !== "done");
    if (!s) { // the queue follows the stages: a finished video is "done" (ready to upload) until you mark it uploaded
      const q = readJson(queueFile), t = q.topics.find((x) => x.slug === slug);
      if (t && t.status === "active") { t.status = "done"; t.doneAt = new Date().toISOString().slice(0, 10); writeJson(queueFile, q); }
      console.log("✓ all stages done"); return;
    }
    if (st.stages[s.id].status === "running") { console.log(`… ${s.label} is already running (another process)`); return; }
    if (s.who !== "auto") { console.log(`⏸ waiting for ${s.who === "user" ? "your approval" : "Claude"}: ${s.label}`); setStage(slug, s.id, { status: "waiting" }); return; }
    console.log(`▶ ${s.label}`);
    await runStage(s.id, slug);
  }
}

function approve(slug, gate, ok, note = "") {
  const gates = ["approve_script", "approve_draft", "factcheck", "plan"];
  if (!gates.includes(gate)) throw new Error(`gate must be one of ${gates.join(", ")}`);
  if (ok) return setStage(slug, gate, { status: "done", note: note || "approved" });
  // reject: back to the stage before it, with the note as the change request
  const back = { approve_script: "script", factcheck: "script", approve_draft: "plan", plan: "photos" }[gate];
  setStage(slug, gate, { status: "rejected", note: note || "rejected" });
  return setStage(slug, back === "script" ? "factcheck" : "plan", { status: "waiting", request: note });
}

function status(slug) {
  const slugs = slug ? [slug] : readdirSync(PROJ).filter((d) => existsSync(path.join(PROJ, d, "auto.json")));
  for (const s of slugs) {
    const st = loadState(s);
    console.log(`\n${s}`);
    for (const x of STAGES) { const v = st.stages[x.id]; console.log(`  ${{ done: "✓", running: "▶", waiting: "⏸", failed: "✗", rejected: "↩", todo: "·" }[v.status] || "·"} ${x.label.padEnd(26)} ${v.status}${v.error ? " · " + v.error.slice(0, 100) : ""}${v.note ? " · " + v.note.slice(0, 80) : ""}`); }
  }
}

// ---------------------------------------------------------------- local dashboard
const jobs = new Map(); // slug → { stage, child }
function startJob(slug, stage) {
  if (jobs.has(slug)) throw new Error(`${slug} is already running ${jobs.get(slug).stage}`);
  const child = spawn(process.execPath, [path.join(AUTO, "studio.mjs"), stage === "next" ? "next" : "run", ...(stage === "next" ? [slug] : [stage, slug])], { cwd: ROOT, stdio: "ignore", windowsHide: true });
  jobs.set(slug, { stage, child, at: Date.now() });
  child.on("exit", () => jobs.delete(slug));
}
function files(slug) {
  const d = dirOf(slug), list = [];
  const add = (p, label) => { if (existsSync(p)) list.push({ label, path: rel(p), size: statSync(p).size }); };
  add(path.join(d, "script.md"), "Script"); add(path.join(d, "research/facts.md"), "Research facts"); add(path.join(d, "factcheck.md"), "Claude fact check");
  add(path.join(d, "work/check/sheet-draft.jpg"), "Draft frame sheet"); add(path.join(d, "work/draft/draft-mix.mp4"), "Draft video");
  add(path.join(d, "work/photos/contact-1.jpg"), "Photo contact sheet 1");
  for (const f of existsSync(OUT) ? readdirSync(OUT).filter((f) => f.startsWith(slug + ".")) : []) add(path.join(OUT, f), "Final: " + f.slice(slug.length + 1));
  return list;
}
function state() {
  const q = readJson(queueFile, { topics: [] });
  return { ...q, topics: q.topics.map((t) => {
    if (t.manual) return t;
    const has = existsSync(path.join(dirOf(t.slug), "auto.json"));
    return { ...t, state: has ? loadState(t.slug) : null, running: jobs.get(t.slug)?.stage || null, files: has ? files(t.slug) : [] };
  }), stages: STAGES };
}
const send = (res, code, body, type = "application/json") => { res.writeHead(code, { "content-type": type, "cache-control": "no-store" }); res.end(type === "application/json" ? JSON.stringify(body) : body); };
function serve(port) {
  createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    try {
      if (url.pathname === "/") return send(res, 200, readFileSync(path.join(AUTO, "dashboard/index.html")), "text/html; charset=utf-8");
      if (url.pathname === "/api/state") return send(res, 200, state());
      if (url.pathname === "/api/packet") { // free claude.ai: prompt + data for a Claude gate
        const { buildPacket } = await import("./packet.mjs");
        const p = buildPacket(url.searchParams.get("slug"), url.searchParams.get("gate"));
        return send(res, 200, { text: p.text, images: p.images.map((x) => "/file?path=" + encodeURIComponent(x)) });
      }
      if (url.pathname === "/file") { // read-only, only this channel's project + output folders
        const p = path.resolve(ROOT, url.searchParams.get("path") || "");
        if (!(p.startsWith(PROJ + path.sep) || p.startsWith(OUT + path.sep)) || !existsSync(p)) return send(res, 404, { error: "not found" });
        const type = { ".md": "text/plain; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".mp4": "video/mp4", ".srt": "text/plain; charset=utf-8", ".log": "text/plain; charset=utf-8" }[path.extname(p)] || "application/octet-stream";
        res.writeHead(200, { "content-type": type, "content-length": statSync(p).size }); return createReadStream(p).pipe(res);
      }
      if (req.method !== "POST" || req.headers["x-se"] !== "1") return send(res, 404, { error: "not found" });
      const body = JSON.parse(await new Promise((r) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => r(b || "{}")); }));
      const q = readJson(queueFile);
      const t = q.topics.find((x) => x.slug === body.slug);
      if (!t) return send(res, 400, { error: "unknown topic" });
      if (url.pathname === "/api/start") { t.status = "active"; writeJson(queueFile, q); const st = loadState(t.slug); saveState(st); startJob(t.slug, "next"); return send(res, 200, { ok: true }); }
      if (url.pathname === "/api/run") { startJob(t.slug, body.stage); return send(res, 200, { ok: true }); }
      if (url.pathname === "/api/approve") {
        approve(t.slug, body.gate, !!body.ok, body.note);
        if (body.ok && ["approve_script", "approve_draft"].includes(body.gate)) startJob(t.slug, "next");
        return send(res, 200, { ok: true });
      }
      if (url.pathname === "/api/answer") { // free claude.ai answer for a Claude gate → checked + applied; a finished plan starts the draft
        const { applyAnswer } = await import("./packet.mjs");
        try { const r = await applyAnswer(t.slug, body.gate, body.text); if (body.gate === "plan") startJob(t.slug, "next"); return send(res, 200, { ok: true, result: r }); }
        catch (e) { return send(res, 400, { error: e.message }); }
      }
      if (url.pathname === "/api/uploaded") { t.status = "uploaded"; t.uploadedAt = new Date().toISOString().slice(0, 10); if (body.url) t.youtube = body.url; writeJson(queueFile, q); return send(res, 200, { ok: true }); }
      if (url.pathname === "/api/topic") { Object.assign(t, body.patch || {}); writeJson(queueFile, q); return send(res, 200, { ok: true }); }
      send(res, 404, { error: "not found" });
    } catch (e) { send(res, 500, { error: String(e.message || e) }); }
  }).listen(port, "127.0.0.1", () => console.log(`Strange Earth Auto dashboard: http://localhost:${port}`));
}

const [cmd, a, b, c] = process.argv.slice(2);
try {
  if (cmd === "serve") serve(Number(process.argv[process.argv.indexOf("--port") + 1]) || 8787);
  else if (cmd === "run") { await runStage(a, b); console.log(`✓ ${a} done`); }
  else if (cmd === "next") await next(a);
  else if (cmd === "approve") { approve(a, b, true, c); console.log(`✓ ${b} approved`); }
  else if (cmd === "reject") { approve(a, b, false, c); console.log(`↩ ${b} sent back`); }
  else if (cmd === "status") status(a);
  else console.log(readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(0, 8).join("\n"));
} catch (e) { console.error("✗", e.message); process.exit(1); }
