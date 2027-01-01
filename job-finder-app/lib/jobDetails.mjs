// Reads the full description of one job. Shared by the app and the job-search skill.
//   1. Greenhouse, Lever and Ashby: their free public job APIs.
//   2. Other sites: Serper's scrape endpoint (uses Serper credits).
//   3. Sites whose terms forbid scraping: not fetched; the user opens those in the browser.
import { SerperError } from "./jobs.mjs";

const NO_SCRAPE = /(^|\.)(linkedin|indeed|glassdoor|jobstreet|jobsdb|seek|foundit)\.(com|in|co|net)(\.[a-z]{2})?$/i;
const MAX_CHARS = 20_000;

/** @param {string} url */
export function canReadDetails(url) {
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) && !NO_SCRAPE.test(u.hostname);
  } catch {
    return false;
  }
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", bull: "•" };
const decode = (s) =>
  s.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, d, h, name) => {
    const code = d ? Number(d) : h ? parseInt(h, 16) : 0;
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : (ENTITIES[name?.toLowerCase()] ?? (name === "apos" ? "'" : all));
  });

export function htmlToText(html) {
  // Greenhouse sends its HTML entity-encoded, so decode once before removing tags and once after.
  const src = /^\s*&lt;/.test(html) ? decode(html) : html;
  return decode(
    src
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
      .replace(/<li[^>]*>/gi, "\n• ")
      .replace(/<(br|\/p|\/div|\/h\d|\/ul|\/ol)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function fromBoard(url, fetchImpl) {
  const get = async (api) => {
    const r = await fetchImpl(api, { signal: AbortSignal.timeout(20_000) });
    return r.ok ? r.json() : null;
  };
  let m = url.match(/greenhouse\.io\/([\w-]+)\/jobs\/(\d+)/i);
  if (m) {
    const j = await get(`https://boards-api.greenhouse.io/v1/boards/${m[1]}/jobs/${m[2]}`);
    return j?.content ? htmlToText(j.content) : null;
  }
  m = url.match(/jobs\.lever\.co\/([\w.-]+)\/([0-9a-f-]{36})/i);
  if (m) {
    const j = await get(`https://api.lever.co/v0/postings/${m[1]}/${m[2]}`);
    if (!j?.descriptionPlain) return null;
    const lists = (j.lists ?? []).map((l) => `${l.text}\n${htmlToText(l.content)}`);
    return [j.descriptionPlain, ...lists, j.additionalPlain].filter(Boolean).join("\n\n").trim();
  }
  m = url.match(/jobs\.ashbyhq\.com\/([^/?]+)\/([0-9a-f-]{36})/i);
  if (m) {
    const board = await get(`https://api.ashbyhq.com/posting-api/job-board/${m[1]}`);
    return board?.jobs?.find((j) => j.id === m[2])?.descriptionPlain ?? null;
  }
  return null;
}

/**
 * @param {string} url
 * @param {{key?: string, fetchImpl?: typeof fetch}} opts
 * @returns {Promise<{text: string, via: "job board API" | "Serper scrape", creditsUsed: number}>}
 */
export async function readJob(url, { key = "", fetchImpl = fetch } = {}) {
  if (!canReadDetails(url)) throw new Error("This site does not allow automated reading. Open the job in your browser instead.");
  const board = await fromBoard(url, fetchImpl).catch(() => null);
  if (board) return { text: board.replace(/\n\s*\n\s*\n+/g, "\n\n").slice(0, MAX_CHARS), via: "job board API", creditsUsed: 0 };
  if (!key) throw new SerperError("invalid_key", "Add a Serper API key to read this page.");
  let res;
  try {
    res = await fetchImpl("https://scrape.serper.dev", {
      method: "POST",
      headers: { "X-API-KEY": key, "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
      signal: AbortSignal.timeout(40_000),
    });
  } catch {
    throw new SerperError("unavailable", "The page took too long to read. Open it in your browser instead.");
  }
  if (res.status === 401 || res.status === 403) throw new SerperError("invalid_key", "Serper rejected the API key.");
  const data = res.ok ? await res.json() : null;
  const text = String(data?.text ?? "").trim();
  if (text.length < 200) throw new Error("The page could not be read (it may be closed or need a login). Open it in your browser instead.");
  return { text: text.slice(0, MAX_CHARS), via: "Serper scrape", creditsUsed: Number(data.credits ?? 1) };
}
