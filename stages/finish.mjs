// Stage "finish": YouTube description (npm run explainer -- describe, then shortened under 5,000 chars: bare source links, photo credits
// grouped by author, only photos on screen, per-track music credits, honest disclaimer) + 3 thumbnails (edit.json "thumbs") → output/strange-earth/
import { readFileSync, writeFileSync, existsSync, readdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { ROOT, OUT, run, logTo, dirOf, readJson } from "../lib.mjs";
import { isStock, stockLine } from "./clips-core.mjs";
import { buildScenes } from "../build-scenes.mjs";

const TRACKS = { "night-vigil": "Night Vigil", "floating-cities": "Floating Cities", "echoes-of-time": "Echoes of Time v2", "lost-time": "Lost Time" };

export default async function finish(slug) {
  const log = logTo(slug, "finish"), dir = dirOf(slug);
  run("node", ["scripts/explainer.mjs", "describe", `strange-earth/${slug}`]);
  const f = path.join(OUT, `${slug}.description.txt`);
  let d = readFileSync(f, "utf8");
  const credits = readJson(path.join(dir, "footage/credits.json"), []), index = readJson(path.join(dir, "footage/index.json"), []);
  const used = new Set(buildScenes(slug).used);
  const hasAi = index.some((x) => x.kind === "ai" && used.has(x.id)), hasContext = index.some((x) => x.kind === "context" && used.has(x.id));
  d = d.replace(/Every photo, satellite image and map shows the real place\..*\n/, `Every photo of the place in this video is a real photo of it (Wikimedia Commons, free licences)${hasContext ? "; some photos show related places or events and are labelled on screen" : ""}. Maps and diagrams are simplified illustrations.${hasAi ? " Shots tagged AI RECONSTRUCTION are illustrations, not photos." : " No AI images."}\n`);
  d = d.replace(/Sources:\n([\s\S]*?)\n\n/, (m, body) => "Sources:\n" + body.split("\n").map((l) => {
    const urls = [...l.matchAll(/https?:\/\/[^\s·]+/g)].map((u) => u[0].replace(/^https?:\/\/(www\.)?/, ""));
    const name = l.replace(/^- /, "").split(/: http/)[0].replace(/ \([^)]*\)$/, "").trim();
    return `- ${name}: ${urls.slice(0, 2).join(" · ")}`;
  }).join("\n") + "\n\n");
  const by = new Map();
  for (const c of credits) {
    if (isStock(c) || !used.has(c.file.split("-")[0])) continue;
    const a = c.author.replace(/^Photo by |\.$/g, "").replace(/ from .*$/, "").trim();
    if (!by.has(a)) by.set(a, new Set()); by.get(a).add(c.license);
  }
  const stock = stockLine(credits.filter((c) => used.has(c.file.split("-")[0])));
  const img = [...by].map(([a, l]) => `${a} (${[...l].join(", ")})`).join("; ");
  const edit = readJson(path.join(dir, "edit.json"), {});
  const tracks = [...new Set((edit.music && edit.music.length ? edit.music.map((m) => m[0]) : ["night-vigil", "floating-cities", "echoes-of-time", "lost-time"]))];
  const music = tracks.map((t) => `Music: "${TRACKS[t] || t}" by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 License`).join("\n");
  d = d.replace(/Credits:\n[\s\S]*?\n\nSTRANGE EARTH/, `Credits:\n${music}\nPhotos via Wikimedia Commons: ${img}. Licences: creativecommons.org/licenses\n${stock ? stock + "\n" : ""}\nSTRANGE EARTH`);
  let body = d.split("\n----- tags")[0];
  if (body.length > 4900) { // last resort: cut the photo author list
    const over = body.length - 4850;
    d = d.replace(img, img.slice(0, Math.max(200, img.length - over)).replace(/;[^;]*$/, "") + "; and other Wikimedia Commons authors");
    body = d.split("\n----- tags")[0];
  }
  writeFileSync(f, d);
  log(`description: ${body.length} chars · ${by.size} photo authors · ${used.size} photos`);
  // thumbnails
  const chrome = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(existsSync);
  const u = (p) => "file:///" + p.split(path.sep).join("/");
  const tmp = path.join(process.env.TEMP || "/tmp", "se-auto-thumb");
  const fileOf = (id) => path.join(dir, "footage", readdirSync(path.join(dir, "footage")).find((x) => x.startsWith(id)));
  const pub = readJson(path.join(dir, "publish.json"), {});
  const thumbs = edit.thumbs && edit.thumbs.length ? edit.thumbs : [];
  if (!thumbs.length) log("⚠ no thumbs in edit.json: Claude adds 3 (2–4 words that do not repeat the title)");
  thumbs.slice(0, 3).forEach((v, i) => {
    const png = tmp + ".png", out = path.join(OUT, `${slug}.thumb-${i + 1}.jpg`);
    const params = { side: "left", ...v, img: u(fileOf(v.img)) };
    shoot(chrome, png, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${tmp}-profile`, "--virtual-time-budget=6000", "--window-size=1280,720", `--screenshot=${png}`, u(path.join(ROOT, "graphics/compositions/strange-earth-brand/thumb.html")) + "?" + new URLSearchParams(params)]);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-q:v", "2", out]);
    log(`✓ thumbnail ${i + 1}: "${v.l1} ${v.l2}" (title: ${pub.title})`);
  });
  // news-style set (thumb-news-N.jpg): same photos, red label + white headline bar; optional per-thumb "news": { tag, head, pa, b, pb, glow, ring, arrow }
  // (glow/ring/arrow are in the 1280x720 frame of thumb-news.html). Honest-title rule still applies: the headline must be true to the video.
  thumbs.slice(0, 3).forEach((v, i) => {
    const n = v.news || {}, png = tmp + ".png", out = path.join(OUT, `${slug}.thumb-news-${i + 1}.jpg`);
    const head = (n.head || [v.l1, v.l2].filter(Boolean).join(" ")).toUpperCase(), tag = (n.tag || v.tag || "").toUpperCase();
    const params = { a: u(fileOf(n.img || v.img)), pa: n.pa || v.pos || "50% 50%", tag, head };
    if (n.b) { params.b = u(fileOf(n.b)); params.pb = n.pb || "50% 50%"; }
    for (const k of ["glow", "ring", "arrow"]) if (n[k]) params[k] = n[k];
    shoot(chrome, png, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${tmp}-profile`, "--virtual-time-budget=6000", "--window-size=1280,720", `--screenshot=${png}`, u(path.join(ROOT, "graphics/compositions/strange-earth-brand/thumb-news.html")) + "?" + new URLSearchParams(params)]);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-q:v", "2", out]);
    log(`✓ news thumbnail ${i + 1}: [${tag}] ${head}`);
  });
  return { descriptionChars: body.length, thumbs: Math.min(3, thumbs.length), newsThumbs: Math.min(3, thumbs.length) };
}

// Chrome sometimes writes the picture but never exits (this stopped a finished video for 50 minutes): 90 s per try, 3 tries
function shoot(chrome, png, args) {
  for (let i = 1; ; i++) {
    rmSync(png, { force: true });
    try { execFileSync(chrome, args, { stdio: "ignore", timeout: 90000, killSignal: "SIGKILL" }); } catch (e) { if (i >= 3 && !existsSync(png)) throw e; }
    if (existsSync(png)) return;
    if (i >= 3) throw new Error("Chrome made no thumbnail picture");
  }
}
