// Stage "research": Wikipedia articles (en.wikipedia API via curl) + a few web pages (OmniRoute search/fetch) → research/*.txt + research/facts.md
// Free LLM only condenses; the Claude fact check later compares the script against these raw files, not against facts.md.
import { writeFileSync, mkdirSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { dirOf, topicOf, wikiApi, ask, logTo, webSearch, fetchMd, llmAvailable } from "../lib.mjs";

// reference links worth reading (news, science, UNESCO, governments, universities)
const GOOD = /unesco\.org|bbc\.|nytimes\.com|theguardian\.com|japantimes\.co\.jp|nationalgeographic\.com|smithsonianmag\.com|cnn\.com|reuters\.com|apnews\.com|\.gov|\.edu|nature\.com|science\.org|usgs\.gov|nasa\.gov|atlasobscura\.com|washingtonpost\.com|npr\.org|newscientist\.com|scientificamerican\.com|britannica\.com|history\.com|independent\.co\.uk|telegraph\.co\.uk|time\.com|abc\.net\.au|nippon\.com|aljazeera\.com|dw\.com|france24\.com|cbsnews\.com|nbcnews\.com|latimes\.com|wired\.com|livescience\.com|phys\.org/i;

export default async function research(slug) {
  const t = topicOf(slug); if (!t) throw new Error(`${slug} is not in queue.json`);
  const log = logTo(slug, "research");
  const dir = path.join(dirOf(slug), "research"); mkdirSync(dir, { recursive: true });
  const sources = [];
  // 1. Wikipedia: titles from queue.json, else the top search hits
  let titles = t.wiki || [];
  if (!titles.length) titles = wikiApi({ action: "query", list: "search", srsearch: t.topic, srlimit: 3 }).query.search.map((s) => s.title);
  for (const title of titles) {
    const j = wikiApi({ action: "query", prop: "extracts|info", explaintext: 1, inprop: "url", redirects: 1, titles: title });
    const pg = Object.values(j.query.pages)[0];
    if (!pg || !pg.extract) { log("✗ no Wikipedia article:", title); continue; }
    const id = `S${sources.length + 1}`, f = `wiki-${pg.title.replace(/[^\w]+/g, "_")}.txt`;
    writeFileSync(path.join(dir, f), `${pg.title}\n${pg.fullurl}\n\n${pg.extract.replace(/\n== (See also|References|External links|Further reading|Notes) ==[\s\S]*$/, "").slice(0, 60000)}`);
    sources.push({ id, kind: "wikipedia", title: pg.title, url: pg.fullurl, file: f });
    log(`✓ ${id} Wikipedia: ${pg.title} (${pg.extract.length} chars)`);
  }
  // 2. web pages (news, science) through OmniRoute; skipped if the gateway is down
  try {
    const search = (q, o) => webSearch(q, o?.n), fetchPage = fetchMd; // OmniRoute on the PC, Jina reader in the cloud
    const seen = new Set(sources.map((s) => s.url));
    for (const q of t.webQueries || [`${t.topic} history facts`, `${t.topic} news`]) {
      const all = await search(q, { n: 6 }).catch(() => []);
      if (!all.length) log(`· search gave nothing: ${q}`);
      const hits = all.filter((h) => h.url && !/wikipedia\.org|youtube\.com|tiktok|instagram|facebook|pinterest|reddit/.test(h.url) && !seen.has(h.url)).slice(0, 2);
      for (const h of hits) {
        seen.add(h.url);
        try {
          const md = await fetchPage(h.url);
          if (!md || md.length < 1500) continue;
          const id = `S${sources.length + 1}`, f = `web-${sources.length + 1}.md`;
          writeFileSync(path.join(dir, f), `${h.title}\n${h.url}\n\n${md.slice(0, 20000)}`);
          sources.push({ id, kind: "web", title: h.title, url: h.url, file: f });
          log(`✓ ${id} web: ${h.title.slice(0, 70)} · ${h.url}`);
        } catch (e) { log("· skip", h.url, e.message.slice(0, 80)); }
      }
    }
    // search often returns nothing on the free tier: fall back to the reference links of the main Wikipedia article
    if (sources.filter((s) => s.kind === "web").length < 2 && sources[0]) {
      const j = wikiApi({ action: "query", prop: "extlinks", ellimit: 500, redirects: 1, titles: sources[0].title });
      const links = (Object.values(j.query.pages)[0].extlinks || []).map((l) => l["*"]).filter((u) => /^https?:/.test(u) && GOOD.test(u) && !seen.has(u));
      log(`· web search gave too little; trying ${links.length} reference links from Wikipedia`);
      for (const u of links) {
        if (sources.filter((s) => s.kind === "web").length >= 4) break;
        seen.add(u);
        try {
          const md = await fetchPage(u);
          if (!md || md.length < 2500 || /captcha|access denied|subscribe to continue|404 not found/i.test(md.slice(0, 3000))) continue;
          const id = `S${sources.length + 1}`, f = `web-${sources.length + 1}.md`, title = (md.match(/^Title:\s*(.+)$/m) || md.match(/^#\s+(.+)$/m) || [, u])[1].trim().slice(0, 120);
          writeFileSync(path.join(dir, f), `${title}
${u}

${md.slice(0, 20000)}`);
          sources.push({ id, kind: "web", title, url: u, file: f });
          log(`✓ ${id} reference: ${title.slice(0, 70)} · ${u}`);
        } catch (e) { log("· skip", u, e.message.slice(0, 80)); }
      }
    }
  } catch (e) { log("· web sources skipped:", e.message.slice(0, 120)); }
  writeFileSync(path.join(dir, "sources.json"), JSON.stringify(sources, null, 1));
  // 3. fact list (free LLM), every line tagged with its source id; without a free LLM Claude reads the raw sources in the script packet
  const facts = [];
  if (!llmAvailable()) {
    writeFileSync(path.join(dir, "facts.md"), `# Research: ${t.topic}\n\nNo free LLM here: Claude writes the script straight from the raw sources (research/*.txt|*.md).\n\n${sources.map((s) => `- ${s.id} ${s.title}: ${s.url}`).join("\n")}\n`);
    log(`research done: ${sources.length} sources (no fact list: no free-LLM key)`);
    return { sources: sources.length, facts: false };
  }
  for (const s of sources) {
    const text = readFileSync(path.join(dir, s.file), "utf8").slice(0, 24000);
    const out = await ask(`Source ${s.id}: "${s.title}" (${s.url})\n\n${text}\n\n---\nList the 25–40 most important CONCRETE facts in this source about: ${t.topic}. Dates, numbers (with units), names, events, causes, current state, dangers, human stories. One fact per line, starting with "- [${s.id}] ". Copy numbers exactly as the source gives them. No facts that are not in the source.`, { system: "You extract facts from a source text. Never add outside knowledge." });
    facts.push(`## ${s.id} ${s.title}\n${s.url}\n${out.split("\n").filter((l) => /^\s*-\s*\[S\d+\]/.test(l)).join("\n")}`);
    log(`✓ facts from ${s.id}`);
  }
  writeFileSync(path.join(dir, "facts.md"), `# Research: ${t.topic}\n\n${facts.join("\n\n")}\n`);
  log(`research done: ${sources.length} sources → ${path.join("research", "facts.md")}`);
  return { sources: sources.length };
}
