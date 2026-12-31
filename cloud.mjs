// Strange Earth Auto ↔ GitHub (public repo, see PLAN.md "Online"). Token: SE_GH_TOKEN in projects/strange-earth-auto/.env (never printed).
//   node projects/strange-earth-auto/cloud.mjs sync            pull dashboard actions (approve / start / uploaded) → apply here → run stages → push state
//   node projects/strange-earth-auto/cloud.mjs engine          copy the render engine (scripts, kits, profile) into engine/ (part of sync)
//   node projects/strange-earth-auto/cloud.mjs render <slug> [draft|delivery]   bundle → release se-<slug> → start the cloud render (matrix per scene + mix)
//   node projects/strange-earth-auto/cloud.mjs wait <slug>     wait for that cloud render, then download the final mp4 + srt into output/strange-earth/
//   node projects/strange-earth-auto/cloud.mjs preview <slug>  720p draft preview → release (so the draft can be watched on the phone)
//   node projects/strange-earth-auto/cloud.mjs runs            last cloud runs
//   node projects/strange-earth-auto/cloud.mjs pc-voice [slug] voice on the PC for videos whose cloud run failed on a missing AI33_API_KEY secret (also part of sync)
// Network quirks on this PC: Node fetch times out → curl; github.com sometimes times out → retries.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, copyFileSync, statSync, rmSync, cpSync } from "node:fs";
import { execFileSync, spawnSync, spawn } from "node:child_process";
import path from "node:path";
import { buildPacket, applyAnswer } from "./packet.mjs";
import { ROOT, AUTO, PROJ, OUT, STAGES, readJson, writeJson, loadState, setStage, saveState, queueFile, dirOf, sleep } from "./lib.mjs";

const env = Object.fromEntries((existsSync(path.join(AUTO, ".env")) ? readFileSync(path.join(AUTO, ".env"), "utf8") : "").split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]));
const cfg = readJson(path.join(AUTO, "cloud/config.json"), {});
const REPO = cfg.repo || "shaikhsamiuddin848-droid/strange-earth-auto";
const TOKEN = env.SE_GH_TOKEN || process.env.SE_GH_TOKEN; // .env on the PC, the job's token in GitHub Actions
const need = () => { if (!TOKEN) { console.error("SE_GH_TOKEN missing in projects/strange-earth-auto/.env"); process.exit(1); } };

// ---------------------------------------------------------------- GitHub (curl)
export function gh(p, { method = "GET", body, file, accept = "application/vnd.github+json", upload = false, raw = false, tries = 5 } = {}) {
  need();
  const url = upload ? p : `https://api.github.com/repos/${REPO}${p}`;
  for (let i = 1; ; i++) {
    const args = ["-s", "-L", "-m", upload ? "10800" : "90", "-X", method, "-H", `Authorization: Bearer ${TOKEN}`, "-H", `Accept: ${accept}`, "-H", "X-GitHub-Api-Version: 2022-11-28", "-w", "\n%{http_code}"];
    if (body !== undefined) args.push("-H", "Content-Type: application/json", "--data-binary", "@-");
    if (file) args.push("-H", "Content-Type: application/octet-stream", "--data-binary", `@${file}`);
    const r = spawnSync("curl", [...args, url], { input: body !== undefined ? JSON.stringify(body) : undefined, maxBuffer: 1 << 30 });
    const buf = r.stdout || Buffer.alloc(0), cut = buf.lastIndexOf(10), code = +buf.subarray(cut + 1).toString(), out = buf.subarray(0, cut);
    if (code >= 200 && code < 300) return raw ? out : out.length ? JSON.parse(out.toString()) : {};
    if (code === 404 && method === "GET") return null;
    if (i >= tries || (code >= 400 && code < 500 && code !== 429)) throw new Error(`GitHub ${method} ${p.slice(0, 80)} → ${code}: ${out.toString().slice(0, 300)}`);
    spawnSync(process.execPath, ["-e", `setTimeout(()=>{},${6000 * i})`]);
  }
}
const repoDir = AUTO; // projects/strange-earth-auto is the git working copy
function git(...a) {
  need();
  for (let i = 1; ; i++) {
    try {
      if (process.env.GITHUB_ACTIONS) return execFileSync("git", a, { cwd: repoDir, stdio: ["ignore", "pipe", "pipe"] }).toString(); // actions/checkout already set the credentials
      return execFileSync("git", ["-c", "credential.helper=", "-c", `http.extraHeader=Authorization: Basic ${Buffer.from("x-access-token:" + TOKEN).toString("base64")}`, ...a], { cwd: repoDir, stdio: ["ignore", "pipe", "pipe"] }).toString();
    } catch (e) {
      const msg = String(e.stderr || e.message);
      if (i >= 5 || !/Failed to connect|Could not resolve|timed out|Connection reset|early EOF|unexpected disconnect|RPC failed|SSL/i.test(msg)) throw new Error(msg.replace(/Authorization: Basic \S+/g, "Authorization: ***").trim());
      execFileSync(process.execPath, ["-e", `setTimeout(()=>{},${10000 * i})`]);
    }
  }
}

// ---------------------------------------------------------------- engine/ = what the cloud render needs, laid out like this folder
export function engine() {
  const E = path.join(AUTO, "engine");
  const files = ["scripts/render-scenes.sh", "scripts/mix-explainer.mjs", "scripts/explainer.mjs", "scripts/ai33-tts.mjs", "scripts/publish-kit.mjs", "scripts/lib.mjs", "scripts/llm.mjs", "channels/strange-earth/profile.json", "channels/strange-earth/rules.md", "graphics/package.json", "graphics/hyperframes.json", "graphics/meta.json", "graphics/index.html",
    "graphics/assets/explainer/kit.js", "graphics/assets/strange-earth/se.js", "graphics/assets/strange-earth/world.js", "graphics/compositions/strange-earth-brand/thumb.html", "graphics/compositions/strange-earth-brand/thumb-news.html"];
  for (const f of files) { const d = path.join(E, f); mkdirSync(path.dirname(d), { recursive: true }); copyFileSync(path.join(ROOT, f), d); }
  for (const f of readdirSync(path.join(ROOT, "music/strange-earth"))) { mkdirSync(path.join(E, "music/strange-earth"), { recursive: true }); copyFileSync(path.join(ROOT, "music/strange-earth", f), path.join(E, "music/strange-earth", f)); }
  return E;
}

// ---------------------------------------------------------------- state/ = small files the online dashboard shows
const STATE = path.join(AUTO, "state");
const upMark = (slug) => path.join(dirOf(slug), "work/uploading");
const uploading = (slug) => { try { return Date.now() - statSync(upMark(slug)).mtimeMs < 3 * 3600e3; } catch { return false; } };
function exportState() {
  mkdirSync(STATE, { recursive: true });
  const q = readJson(queueFile);
  writeJson(path.join(STATE, "queue.json"), q);
  const hb = readJson(path.join(STATE, "heartbeat.json"), {}); // "PC last seen" on the dashboard, bumped at most hourly (no commit every 10 min)
  if (!hb.at || Date.now() - Date.parse(hb.at) > 3600e3) writeJson(path.join(STATE, "heartbeat.json"), { at: new Date().toISOString() });
  for (const t of q.topics) {
    if (t.manual || uploading(t.slug) || !existsSync(path.join(dirOf(t.slug), "auto.json"))) continue;
    // state/ is newer than this copy (the PC may hold an old one of another video): keep it, never overwrite it
    if (String(readJson(path.join(STATE, t.slug, "auto.json"), {}).updated || "") > String(readJson(path.join(dirOf(t.slug), "auto.json"), {}).updated || "")) continue;
    const d = dirOf(t.slug), S = path.join(STATE, t.slug); mkdirSync(S, { recursive: true });
    const cp = (src, dst = path.basename(src)) => { if (existsSync(src)) copyFileSync(src, path.join(S, dst)); };
    cp(path.join(d, "auto.json")); cp(path.join(d, "script.md")); cp(path.join(d, "factcheck.md")); cp(path.join(d, "publish.json")); cp(path.join(d, "research/sources.json"), "sources.json");
    const sheet = path.join(d, "work/check/sheet-draft.jpg");
    if (existsSync(sheet)) spawnSync("ffmpeg", ["-v", "error", "-y", "-i", sheet, "-vf", "scale=1600:-2", "-q:v", "5", path.join(S, "sheet-draft.jpg")]);
    for (const f of existsSync(OUT) ? readdirSync(OUT).filter((f) => f.startsWith(t.slug + ".") && /\.(jpg|txt|srt)$/.test(f)) : []) cp(path.join(OUT, f), f.slice(t.slug.length + 1));
    const rel = readJson(path.join(d, "work/release.json"), null); if (rel) writeJson(path.join(S, "release.json"), rel);
    // free claude.ai packets for the Claude gates that wait (the online dashboard copies them)
    const st = readJson(path.join(d, "auto.json"), { stages: {} });
    for (const gate of ["factcheck", "plan"]) {
      const pf = path.join(S, `packet-${gate}.txt`);
      if (st.stages[gate]?.status !== "waiting") { rmSync(pf, { force: true }); continue; }
      try { writeFileSync(pf, buildPacket(t.slug, gate).text); } catch (e) { console.log(`· no ${gate} packet for ${t.slug}: ${e.message.slice(0, 100)}`); }
      if (gate === "plan") for (const f of readdirSync(path.join(d, "work/photos")).filter((f) => /^contact-\d+\.jpg$/.test(f))) spawnSync("ffmpeg", ["-v", "error", "-y", "-i", path.join(d, "work/photos", f), "-q:v", "4", path.join(S, f)]);
    }
    if (st.stages.plan?.status === "done") for (const f of readdirSync(S).filter((f) => /^contact-\d+\.jpg$/.test(f))) rmSync(path.join(S, f));
  }
}

// ---------------------------------------------------------------- dashboard actions (state/inbox.json, written by the Worker)
const appliedFile = path.join(AUTO, "cloud/applied.json");
async function applyInbox(onlySlug) {
  const inbox = readJson(path.join(STATE, "inbox.json"), []), applied = new Set(readJson(appliedFile, []));
  const started = [];
  for (const a of inbox) {
    if (applied.has(a.id) || (onlySlug && a.slug !== onlySlug)) continue;
    applied.add(a.id);
    try {
      const q = readJson(queueFile), t = q.topics.find((x) => x.slug === a.slug);
      if (!t) continue;
      if (a.type === "start") { t.status = "active"; writeJson(queueFile, q); saveState(loadState(a.slug)); started.push(a.slug); }
      else if (a.type === "approve" || a.type === "reject") {
        const st = loadState(a.slug);
        if (a.type === "approve") setStage(a.slug, a.gate, { status: "done", note: `approved online${a.note ? ": " + a.note : ""}` });
        else {
          setStage(a.slug, a.gate, { status: "rejected", note: a.note || "rejected online" });
          setStage(a.slug, a.gate === "approve_script" ? "factcheck" : "plan", { status: "waiting", request: a.note });
        }
        if (a.type === "approve" && ["approve_script", "approve_draft"].includes(a.gate)) started.push(a.slug);
      } else if (a.type === "uploaded") { t.status = "uploaded"; t.uploadedAt = a.at.slice(0, 10); if (a.url) t.youtube = a.url; writeJson(queueFile, q); }
      else if (a.type === "run") started.push(a.slug);
      else if (a.type === "redo") { // run a stage again (and everything after it), e.g. research with better sources
        reopen(a.slug);
        const i = STAGES.findIndex((x) => x.id === a.stage); if (i < 0) throw new Error("unknown stage " + a.stage);
        for (const x of STAGES.slice(i)) setStage(a.slug, x.id, { status: "todo", result: null, error: null, request: null, note: x.id === a.stage ? "redo: " + (a.note || "") : null });
        started.push(a.slug);
      }
      else if (a.type === "answer") { // free claude.ai answer from the online dashboard
        const f = path.join(STATE, a.slug, `answer-${a.gate}.txt`);
        try { await applyAnswer(a.slug, a.gate, readFileSync(f, "utf8")); if (a.gate === "plan") started.push(a.slug); }
        catch (e) { setStage(a.slug, a.gate, { status: "waiting", error: e.message.slice(0, 1500) }); }
      }
      console.log(`✓ applied ${a.type} ${a.slug}${a.gate ? " " + a.gate : ""}`);
    } catch (e) { console.log(`✗ ${a.type} ${a.slug}: ${e.message}`); }
  }
  writeJson(appliedFile, [...applied]);
  return [...new Set(started)];
}
const running = (slug) => Object.values(loadState(slug).stages).some((v) => v.status === "running");

export async function sync() {
  if (!existsSync(path.join(repoDir, ".git"))) throw new Error("projects/strange-earth-auto is not a git repo yet (cloud.mjs setup)");
  git("pull", "--rebase", "--autostash", "origin", "main");
  if (cfg.runIn === "cloud") { // the videos run in GitHub Actions (pipeline.yml); the PC only keeps the render engine copy up to date
    engine(); git("add", "-A", "engine");
    if (git("status", "--porcelain", "engine").trim()) { git("commit", "-q", "-m", "engine update from the PC"); pushRetry(); console.log("pushed engine"); }
  if (git("rev-list", "--count", "origin/main..HEAD").trim() !== "0") { pushRetry(); console.log("pushed code changes"); } else console.log("cloud mode: nothing to do on the PC");
    if (!process.argv.includes("code")) await pcVoice(); // after the push: a failed voice must not hold back code · "sync code" = only publish code
    return;
  }
  const go = await applyInbox();
  // continue every active video whose next stage is automatic (approvals done online or here)
  const q = readJson(queueFile);
  for (const t of q.topics.filter((t) => t.status === "active" && !t.manual)) {
    if (!existsSync(path.join(dirOf(t.slug), "auto.json")) && !go.includes(t.slug)) continue;
    const st = loadState(t.slug), nxt = STAGES.find((x) => st.stages[x.id].status !== "done");
    if (!nxt || running(t.slug) || nxt.who !== "auto") continue;
    if (nxt.id === "draft" || go.includes(t.slug) || ["research", "script", "voice", "photos", "delivery", "mix", "finish"].includes(nxt.id)) {
      console.log(`▶ ${t.slug}: ${nxt.label}`);
      spawn(process.execPath, [path.join(AUTO, "studio.mjs"), "next", t.slug], { cwd: ROOT, detached: true, stdio: "ignore", windowsHide: true }).unref();
    }
  }
  engine();
  exportState();
  git("add", "-A");
  if (git("status", "--porcelain").trim()) { git("commit", "-q", "-m", `sync ${new Date().toISOString().slice(0, 16)}`); git("push", "-q", "origin", "main"); console.log("pushed"); }
  else console.log("nothing new");
}

// Fallback while the AI33_API_KEY repo secret is missing: a cloud run that failed only on that key is picked up here
// (PC on, key in the root .env): restore the project from the release, run voice + the next automatic stages, upload, push.
export async function pcVoice(only) {
  const rootEnv = path.join(ROOT, ".env");
  if (!existsSync(rootEnv) || !/^AI33_API_KEY=\S+/m.test(readFileSync(rootEnv, "utf8"))) return;
  for (const t of readJson(queueFile).topics.filter((t) => t.status === "active" && !t.manual && (!only || t.slug === only))) {
    if (!readJson(path.join(STATE, t.slug, "auto.json"), null)) continue;
    const st = readJson(path.join(STATE, t.slug, "auto.json"));
    if (!(st.stages.voice?.status === "failed" && /AI33_API_KEY is missing/.test(st.stages.voice.error || ""))) continue;
    console.log(`▶ ${t.slug}: voice on the PC (the AI33_API_KEY repo secret is missing)`);
    const tgz = path.join(ROOT, `project-${t.slug}.tgz`);
    execFileSync("curl", ["-s", "-f", "-L", "-m", "900", "--retry", "5", "-o", tgz, `https://github.com/${REPO}/releases/download/se-${t.slug}/project.tgz`]);
    execFileSync("tar", ["-xzf", path.basename(tgz)], { cwd: ROOT, stdio: "inherit" }); // relative path: tar reads "C:" as a remote host
    rmSync(tgz, { force: true });
    setStage(t.slug, "voice", { status: "todo", error: null, note: "run on the PC (repo secret AI33_API_KEY missing)" });
    try { await job(t.slug); } catch (e) { console.log(`✗ ${t.slug}: ${e.message}`); }
  }
}

// ---------------------------------------------------------------- releases (big files: bundles, scene renders, previews, finals)
function release(slug) {
  const tag = `se-${slug}`;
  return gh(`/releases/tags/${tag}`) || gh("/releases", { method: "POST", body: { tag_name: tag, name: `Strange Earth: ${slug}`, body: "Render files (bundle, scenes, draft preview, final). Made by Strange Earth Auto.", prerelease: true } });
}
// The new file is uploaded under another name first and only then takes the place of the old one: a long upload or a broken one never leaves the release without it.
function uploadAsset(rel, file, name = path.basename(file)) {
  const list = () => gh(`/releases/${rel.id}/assets?per_page=100`) || [], drop = (n) => { for (const x of list().filter((x) => x.name === n)) gh(`/releases/assets/${x.id}`, { method: "DELETE" }); };
  const tmp = "new-" + name;
  drop(tmp);
  const a = gh(rel.upload_url.replace(/\{.*\}$/, "") + `?name=${encodeURIComponent(tmp)}`, { method: "POST", file, upload: true });
  if (a.size !== undefined && a.size !== statSync(file).size) throw new Error(`${name}: only ${a.size} of ${statSync(file).size} bytes arrived`);
  drop(name);
  const b = gh(`/releases/assets/${a.id}`, { method: "PATCH", body: { name } });
  console.log(`✓ uploaded ${name} (${(statSync(file).size / 1e6).toFixed(0)} MB)`);
  return b;
}
function noteRelease(slug, patch) { const f = path.join(dirOf(slug), "work/release.json"); writeJson(f, { ...readJson(f, {}), ...patch, repo: REPO, tag: `se-${slug}` }); }

export function preview(slug) {
  const src = path.join(dirOf(slug), "work/draft/draft-mix.mp4"), dst = path.join(dirOf(slug), "work/draft/draft-preview.mp4");
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", src, "-vf", "scale=1280:-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "28", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", dst]);
  const a = uploadAsset(release(slug), dst);
  noteRelease(slug, { draftPreview: a.browser_download_url });
  return a.browser_download_url;
}

export function render(slug, quality = "delivery", only = []) {
  const tmp = path.join(dirOf(slug), "work/bundle"); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
  const put = (rel) => { const s = path.join(ROOT, rel); if (existsSync(s)) cpSync(s, path.join(tmp, rel), { recursive: true }); };
  put(`graphics/compositions/${slug}`); put(`graphics/assets/${slug}`);
  for (const f of ["vo", "video.json", "work/music-bed.mp3", "work/fx-bed.mp3", "script.md", "publish.json"]) put(`projects/strange-earth/${slug}/${f}`);
  const tgz = path.join(dirOf(slug), "work/bundle.tgz");
  execFileSync("tar", ["-czf", "../bundle.tgz", "."], { cwd: tmp, stdio: "inherit" }); // relative paths: tar reads "C:" as a remote host
  const rel = release(slug);
  const all = only.length ? only : readdirSync(path.join(ROOT, "graphics/compositions", slug)).filter((f) => /^scene-\d\d\.html$/.test(f)).map((f) => f.slice(6, 8));
  // every scene was rendered from this same draft and only the join failed: join again, do not render hours again
  const as = gh(`/releases/${rel.id}/assets?per_page=100`) || [], b0 = as.find((a) => a.name === "bundle.tgz"), draftAt = loadState(slug).stages.draft?.at || "9";
  const old = readJson(path.join(dirOf(slug), "work/release.json"), {});
  const reuse = !only.length && quality === "delivery" && old.quality === "delivery" && b0 && b0.updated_at > draftAt && all.every((n) => as.some((a) => a.name === `scene-${n}.mp4` && a.updated_at > b0.updated_at));
  if (!reuse) uploadAsset(rel, tgz, "bundle.tgz");
  const scenes = reuse ? [] : all;
  const started = new Date(Date.now() - 20000).toISOString(); // before the start: GitHub created_at can be a second earlier than our clock and waitRender would then never find its run
  gh("/actions/workflows/render.yml/dispatches", { method: "POST", body: { ref: "main", inputs: { slug, quality, scenes: JSON.stringify(scenes) } } });
  noteRelease(slug, { renderStarted: started, quality });
  console.log(`started cloud ${quality} render of ${slug} (${reuse ? "join only, scenes reused" : scenes.length + " scenes"})`);
}

export async function waitRender(slug, { maxHours = 5 } = {}) {
  const since = readJson(path.join(dirOf(slug), "work/release.json"), {}).renderStarted || new Date(Date.now() - 3600e3).toISOString();
  const t0 = Date.now();
  for (;;) {
    const runs = gh(`/actions/workflows/render.yml/runs?per_page=10`)?.workflow_runs || [];
    const run = runs.find((r) => r.created_at >= since.slice(0, 19) && (r.display_title || "").includes(slug)) || runs.find((r) => r.created_at >= since.slice(0, 19));
    if (run && run.status === "completed") {
      if (run.conclusion !== "success") throw new Error(`cloud render ${run.conclusion}: ${run.html_url}`);
      const rel = release(slug), assets = gh(`/releases/${rel.id}/assets?per_page=100`) || [];
      mkdirSync(OUT, { recursive: true });
      for (const a of assets.filter((a) => a.name.startsWith(slug + ".") )) {
        const out = path.join(OUT, a.name);
        execFileSync("curl", ["-s", "-L", "-f", "-m", "1200", "--speed-limit", "50000", "--speed-time", "60", "--retry", "5", "--retry-all-errors", "-o", out, a.browser_download_url]);
        console.log(`✓ downloaded ${a.name}`);
        if (a.name.endsWith(".mp4")) noteRelease(slug, { final: a.browser_download_url });
      }
      return run.html_url;
    }
    if (Date.now() - t0 > maxHours * 3600e3) throw new Error("cloud render still not finished after " + maxHours + " h");
    await sleep(60000);
  }
}

// ---------------------------------------------------------------- GitHub Actions job (pipeline.yml): one video, PC off
// The workflow checks out the repo, extracts release se-<slug>/project.tgz into engine/ (SE_ROOT), writes engine/.env from secrets, then runs this.
function pushRetry() {
  for (let i = 1; ; i++) {
    try { git("push", "-q", "origin", "main"); return; }
    catch (e) {
      if (i >= 4) throw e;
      if (process.env.GITHUB_ACTIONS) { git("pull", "--rebase", "--autostash", "origin", "main"); continue; }
      // PC: on a clash our own commit wins, then the newest auto.json of every video is exported again; a stopped rebase never stays behind
      try { git("pull", "--rebase", "--autostash", "-X", "theirs", "origin", "main"); } catch (x) { try { git("rebase", "--abort"); } catch {} throw x; }
      exportState(); git("add", "-A", "state", "queue.json", "cloud/applied.json");
      if (git("diff", "--cached", "--name-only").trim()) git("commit", "-q", "-m", "state reindex " + new Date().toISOString().slice(0, 16));
    }
  }
}
// Save this video's state from the cloud. Another run, a progress note or a dashboard click can push at the same time and the
// rebase then conflicts on state/ files: start again from the remote, put back this video's queue entry + applied action ids, re-export.
// (mine/applied are read BEFORE the push: after a failed rebase the files hold conflict markers and are not valid JSON.)
function pushState(slug) {
  const mine = readJson(queueFile).topics.find((x) => x.slug === slug), applied = readJson(appliedFile, []);
  for (let i = 1; ; i++) {
    exportState();
    git("add", "-A", "state", "queue.json", "cloud/applied.json");
    if (!git("status", "--porcelain", "state", "queue.json", "cloud/applied.json").trim()) return;
    git("commit", "-q", "-m", `cloud: ${slug} ${new Date().toISOString().slice(0, 16)}`);
    try { pushRetry(); console.log("state pushed"); return; }
    catch (e) {
      if (i >= 6 || !process.env.GITHUB_ACTIONS) throw e; // only on the throwaway cloud checkout: never reset the PC's working copy
      console.log("· push conflict, merging with the remote state and trying again");
      try { git("rebase", "--abort"); } catch {}
      git("fetch", "-q", "origin", "main"); git("reset", "-q", "--hard", "origin/main");
      const q = readJson(queueFile), at = q.topics.findIndex((x) => x.slug === slug);
      if (mine) { if (at >= 0) q.topics[at] = mine; else q.topics.push(mine); writeJson(queueFile, q); }
      writeJson(appliedFile, [...new Set([...readJson(appliedFile, []), ...applied])]);
    }
  }
}
function packProject(slug) {
  const parts = [`projects/strange-earth/${slug}`, `graphics/compositions/${slug}`, `graphics/assets/${slug}`].filter((p) => existsSync(path.join(ROOT, p)));
  if (!parts.length) return;
  const tgz = path.join(ROOT, `project-${slug}.tgz`);
  if (!process.env.GITHUB_ACTIONS) { mkdirSync(path.dirname(upMark(slug)), { recursive: true }); writeFileSync(upMark(slug), ""); }
  try { execFileSync("tar", ["-czf", path.basename(tgz), "--exclude=work/draft/*.mp4", "--exclude=work/delivery", "--exclude=work/uploading", "--exclude=work/bundle", "--exclude=*.tgz", ...parts], { cwd: ROOT, stdio: "inherit" }); } catch (e) { rmSync(tgz, { force: true }); rmSync(upMark(slug), { force: true }); throw e; } // disk full: no half-made package stays behind
  try { uploadAsset(release(slug), tgz, "project.tgz"); } finally { rmSync(upMark(slug), { force: true }); if (!process.env.GITHUB_ACTIONS) rmSync(tgz, { force: true }); }
}
function uploadOutputs(slug) {
  if (!existsSync(OUT)) return;
  const rel = release(slug);
  for (const f of readdirSync(OUT).filter((f) => f.startsWith(slug + ".") && !f.endsWith(".mp4"))) uploadAsset(rel, path.join(OUT, f));
}
// a gate done on the PC (projects/network-hq/gate-ai.mjs): fetch the video's project + state, send them back, let the cloud carry on
export function pull(slug) {
  git("pull", "--rebase", "--autostash", "origin", "main");
  const tgz = path.join(ROOT, `project-${slug}.tgz`);
  execFileSync("curl", ["-s", "-f", "-L", "-m", "900", "--retry", "5", "-o", tgz, `https://github.com/${REPO}/releases/download/se-${slug}/project.tgz`]);
  execFileSync("tar", ["-xzf", path.basename(tgz)], { cwd: ROOT, stdio: "inherit" });
  rmSync(tgz, { force: true });
}
// a finished video that is made again: "done" topics are skipped by the cloud, so it must be active first
function reopen(slug) {
  const q = readJson(queueFile), t = q.topics.find((x) => x.slug === slug);
  if (t?.status === "done") { t.status = "active"; delete t.doneAt; writeJson(queueFile, q); }
}
export function pushBack(slug, { pack = true } = {}) {
  reopen(slug);
  if (pack) packProject(slug); pushState(slug);
  gh("/actions/workflows/pipeline.yml/dispatches", { method: "POST", body: { ref: "main", inputs: { slug } } });
  console.log(`✓ ${slug}: pushed, cloud pipeline started`);
}
export async function job(slug) {
  const t = readJson(queueFile).topics.find((x) => x.slug === slug);
  if (!t) throw new Error(`${slug} is not in queue.json`);
  if (t.manual) { console.log(`${slug} is made by hand: nothing to do`); return; }
  let failure = null;
  try {
    await applyInbox(slug);
    const t2 = readJson(queueFile).topics.find((x) => x.slug === slug);
    if (t2.status === "active" && existsSync(path.join(dirOf(slug), "auto.json"))) {
      // one cloud run per video at a time: a step still "running" here belongs to a run that was cut off
      if (process.env.GITHUB_ACTIONS) for (const x of STAGES) if (loadState(slug).stages[x.id]?.status === "running") setStage(slug, x.id, { status: "todo", error: null, note: "the earlier run was cut off, started again" });
      const r = spawnSync(process.execPath, [path.join(AUTO, "studio.mjs"), "next", slug], { cwd: ROOT, stdio: "inherit", env: process.env });
      if (r.status) failure = new Error("a stage failed (see the log above and the dashboard)");
    } else console.log(`${slug}: status ${t2.status}, nothing to run`);
  } catch (e) { failure = e; }
  // always keep the work: project files to the release, small state to the repo
  try { packProject(slug); uploadOutputs(slug); } catch (e) { console.log("✗ could not upload the project: " + e.message); failure ||= e; }
  pushState(slug);
  if (failure) throw failure;
}

const [cmd, a, b] = process.argv.slice(2);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  try {
    if (cmd === "sync") await sync();
    else if (cmd === "job") await job(a);
    else if (cmd === "pc-voice") { git("pull", "--rebase", "--autostash", "origin", "main"); await pcVoice(a); }
    else if (cmd === "engine") console.log("engine →", engine());
    else if (cmd === "render") render(a, b || "delivery", process.argv.slice(5));
    else if (cmd === "wait") console.log("✓", await waitRender(a));
    else if (cmd === "preview") console.log(preview(a));
    else if (cmd === "runs") for (const r of gh("/actions/runs?per_page=8").workflow_runs) console.log(`${r.created_at} ${r.name.padEnd(22)} ${r.status} ${r.conclusion || ""} ${r.html_url}`);
    else console.log(readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(0, 9).join("\n"));
  } catch (e) { console.error("✗", e.message); process.exit(1); }
}
