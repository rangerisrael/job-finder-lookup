// Job search core, shared by the web app (app/api/jobs) and the job-search agent skill
// (.claude/skills/job-search/scripts/find_jobs.mjs). Plain JS so both can import it as is.
// Only job titles and a location are ever sent to Serper: never the resume or contact details.

import { searchFreeBoards } from "./freeBoards.mjs";

const SERPER_URL = "https://google.serper.dev/search";

/** Countries offered in the app. `boards` are local job sites added to the ATS sites below. */
export const COUNTRIES = {
  ph: { name: "Philippines", boards: ["ph.jobstreet.com/job", "onlinejobs.ph/jobseekers/job", "kalibrr.com", "foundit.com.ph"] },
  us: { name: "United States", boards: ["builtin.com/job", "wellfound.com/jobs"] },
  gb: { name: "United Kingdom", boards: ["reed.co.uk/jobs", "totaljobs.com/job"] },
  ca: { name: "Canada", boards: ["jobbank.gc.ca/jobsearch/jobposting"] },
  au: { name: "Australia", boards: ["seek.com.au/job"] },
  sg: { name: "Singapore", boards: ["mycareersfuture.gov.sg/job", "sg.jobstreet.com/job"] },
  in: { name: "India", boards: ["naukri.com/job-listings"] },
  ae: { name: "United Arab Emirates", boards: ["bayt.com/en/uae/jobs"] },
};
/** Company job boards; their full descriptions can be read through public APIs (lib/jobDetails.mjs). */
const ATS_SITES = ["boards.greenhouse.io", "job-boards.greenhouse.io", "jobs.lever.co", "jobs.ashbyhq.com"];

export class SerperError extends Error {
  /** @param {"invalid_key"|"quota"|"rate_limit"|"bad_query"|"unavailable"} kind @param {string} message */
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

/* ---------- Text helpers ---------- */

/** Lower-cases and unifies spellings, so "Sr. Fullstack Engineer" and "Senior Full-Stack Developer" compare equal. */
export function normalize(s) {
  return ` ${String(s ?? "").toLowerCase()} `
    .replace(/full[\s-]?stack/g, "full stack")
    .replace(/front[\s-]?end/g, "front end")
    .replace(/back[\s-]?end/g, "back end")
    .replace(/\bsr\b\.?/g, "senior")
    .replace(/\bjr\b\.?/g, "junior")
    .replace(/\b(engineer|programmer|coder)\b/g, "developer")
    .replace(/\s+/g, " ")
    .trim();
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Whole-word search that copes with names such as C#, C++, .NET and Next.js. */
export function hasTerm(text, term) {
  const t = normalize(term);
  // "Go" and "R" are also ordinary words or letters, so they count only as capitalised words.
  if (/^(go|r|c)$/i.test(term.trim())) return new RegExp(`(?<![\\w.+#&-])${escapeRe(term.trim())}(?![\\w+#&-])`).test(text);
  return !!t && new RegExp(`(?<![a-z0-9])${escapeRe(t)}(?![a-z0-9+#])`).test(normalize(text));
}

const LEVEL_WORDS = new Set(["senior", "junior", "mid", "lead", "principal", "staff", "intern", "level", "associate", "entry"]);
const FILLER = new Set(["and", "or", "of", "the", "a", "an", "in", "for", "with", "to", "remote", "i", "ii", "iii"]);
const titleWords = (s) => normalize(s).split(/[^a-z0-9+#.]+/).filter((w) => w && !LEVEL_WORDS.has(w) && !FILLER.has(w));

/* ---------- Queries ---------- */

/**
 * Don't add intitle: here. Google then wraps most results in google.com/goto links that hide the job's real address.
 *
 * Google queries for a candidate, most useful first. Each one costs one Serper credit.
 * @param {{titles: string[], country?: string, city?: string, remote?: boolean, maxQueries?: number}} p
 * @returns {{q: string, plain: string}[]} `plain` is the version without site: filters, used if the plan rejects them
 */
export function buildQueries({ titles, country = "ph", city = "", remote = false, maxQueries = 9 }) {
  const c = COUNTRIES[country] ?? COUNTRIES.ph;
  const clean = (s) => String(s).replace(/["()]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  const roles = [...new Set(titles.map(clean).filter(Boolean))].slice(0, 3);
  const place = [clean(city), c.name].filter(Boolean).join(" ");
  const where = remote ? `remote ${c.name}` : place;
  const site = (list) => `(${list.map((s) => `site:${s}`).join(" OR ")})`;
  const perRole = roles.map((r) => [
    { q: `${r} ${where} site:linkedin.com/jobs/view`, plain: `${r} job opening apply ${where}` },
    { q: `${r} ${where} ${site(c.boards)}`, plain: `${r} hiring ${where}` },
    { q: `${r} ${where} ${site(ATS_SITES)}`, plain: `${r} careers ${where}` },
  ]);
  // Round-robin, so every target title is searched before the budget runs out.
  const out = [];
  for (let i = 0; i < 3; i++) for (const qs of perRole) out.push(qs[i]);
  return out.slice(0, maxQueries);
}

/* ---------- Serper ---------- */

/** One Google search through Serper. Throws SerperError. */
export async function serperSearch(q, { key, country = "ph", days = 30, fetchImpl = fetch }) {
  const tbs = days <= 1 ? "qdr:d" : days <= 7 ? "qdr:w" : "qdr:m";
  let res;
  try {
    res = await fetchImpl(SERPER_URL, {
      method: "POST",
      headers: { "X-API-KEY": key, "Content-Type": "application/json" },
      body: JSON.stringify({ q, gl: country, hl: "en", num: 10, tbs }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new SerperError("unavailable", "Could not reach Serper. Check your connection and try again.");
  }
  if (res.ok) return res.json();
  const body = await res.text().catch(() => "");
  let msg = "";
  try {
    msg = String(JSON.parse(body).message ?? "");
  } catch {
    /* not JSON */
  }
  if (/credit/i.test(msg)) throw new SerperError("quota", "Your Serper account has no credits left. Check your balance at serper.dev.");
  if (res.status === 401 || res.status === 403) throw new SerperError("invalid_key", "Serper rejected the API key. Copy it again from serper.dev/api-key.");
  if (res.status === 429) throw new SerperError("rate_limit", "Serper is limiting requests. Wait a moment and try again.");
  if (res.status === 400) throw new SerperError("bad_query", msg || "Serper rejected the search query.");
  throw new SerperError("unavailable", `Serper request failed (${res.status}).`);
}

/* ---------- Results → jobs ---------- */

const POSTING_URL =
  /linkedin\.com\/jobs\/view\/|greenhouse\.io\/[^/]+\/jobs\/\d+|lever\.co\/[^/]+\/[0-9a-f-]{20,}|ashbyhq\.com\/[^/]+\/[0-9a-f-]{20,}|jobstreet\.com\/job\/\d+|indeed\.[a-z.]+\/viewjob|onlinejobs\.ph\/jobseekers\/job\/|kalibrr\.com\/(?:[a-z-]+\/)?c\/[^/]+\/jobs\/\d+|seek\.com\.au\/job\/\d+|myworkdayjobs\.com\/.*\/job\/|naukri\.com\/job-listings-|wellfound\.com\/jobs\/\d+|builtin\.com\/job\/|smartrecruiters\.com\/[^/]+\/\d+|workable\.com\/(?:[^/]+\/)?j\/|reed\.co\.uk\/jobs\/[^/]+\/\d+|totaljobs\.com\/job\/|jobbank\.gc\.ca\/jobsearch\/jobposting\/\d+|mycareersfuture\.gov\.sg\/job\//i;
const LISTING_TITLE = /^\d[\d,]*\+?\s.*\b(jobs?|vacancies|openings)\b|\b(jobs|vacancies)\b\s*(in|,|\(|\||-|–|near|now|$)|\bjobs & |job search|now hiring:? \d/i;
const NOT_A_JOB_HOST = /(^|\.)(youtube|facebook|instagram|tiktok|reddit|quora|wikipedia|medium|github|google|coursera|udemy|payscale|x|twitter)\.(com|org)$/i;
const NOT_A_JOB_TITLE = /\b(salary|salaries|how to|interview questions|resume (sample|example|template)|course|bootcamp|what is|tutorial|cover letter)\b/i;

/** The same posting is often found with different tracking parameters. */
function canonical(url) {
  const u = new URL(url);
  const id = ["jk", "gh_jid", "jobId", "id"].map((k) => (u.searchParams.get(k) ? `${k}=${u.searchParams.get(k)}` : "")).filter(Boolean).join("&");
  // LinkedIn serves one job on many country hosts (ph.linkedin.com, www.linkedin.com).
  const host = /linkedin\.com$/.test(u.hostname) ? "linkedin.com" : u.hostname.replace(/^www\./, "");
  return `${host}${u.pathname.replace(/\/$/, "")}${id ? `?${id}` : ""}`.toLowerCase();
}

/** Google shows "3 days ago" or "Dec 20, 2026". Returns the age in days, or null when unknown. */
export function ageInDays(date, now = Date.now()) {
  if (!date) return null;
  const rel = String(date).match(/(\d+)\s*(minute|min|hour|day|week|month)s?\s+ago/i);
  if (rel) return Math.floor(Number(rel[1]) * { minute: 0, min: 0, hour: 0, day: 1, week: 7, month: 30 }[rel[2].toLowerCase()]);
  const at = Date.parse(date);
  return Number.isNaN(at) ? null : Math.max(0, Math.floor((now - at) / 86_400_000));
}

/** Splits a Google result title into job title and company where the site's format makes that clear. */
function splitTitle(raw, url) {
  const t = raw.replace(/\s*[|–-]\s*(LinkedIn|Jobstreet.*|Indeed.*|OnlineJobs\.ph|Kalibrr.*|Greenhouse|SEEK)\s*$/i, "").replace(/\s*\.\.\.$|…$/, "").trim();
  // LinkedIn in Filipino: "React Developer sa Acme — Manila"
  let m = /linkedin\.com/.test(url) ? t.match(/^(.+?) (?:sa|at) (.+?)(?: — (.+))?$/) : null;
  if (m) return { title: m[1], company: m[2], place: m[3] };
  m = t.match(/^(.+?) (?:is )?hiring (.+?)(?: in (.+))?$/i);
  if (m) return { title: m[2], company: m[1] };
  m = t.match(/^Job Application for (.+) at (.+)$/i) ?? t.match(/^(.+?) at ([^|]+)$/i) ?? t.match(/^(.+?) @ ([^|]+)$/);
  if (m) return { title: m[1], company: m[2] };
  const slug = url.match(/(?:greenhouse\.io|jobs\.lever\.co|jobs\.ashbyhq\.com|kalibrr\.com\/c)\/([^/?]+)\//i)?.[1];
  if (slug) {
    const company = decodeURIComponent(slug);
    m = t.match(/^(.+?) - (.+)$/); // Lever puts the company first
    return { title: m && /lever\.co/i.test(url) ? m[2] : t, company };
  }
  return { title: t, company: "" };
}

/** Turns one Google result into a job, or null when it clearly isn't one. */
export function toJob(item, now = Date.now()) {
  let u;
  try {
    u = new URL(item.link);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol) || NOT_A_JOB_HOST.test(u.hostname)) return null;
  const raw = String(item.title ?? "").trim();
  if (!raw || NOT_A_JOB_TITLE.test(raw)) return null;
  const kind = POSTING_URL.test(item.link) ? "posting" : LISTING_TITLE.test(raw) ? "listing" : "page";
  const { title: t, company, place: shownPlace = "" } = kind === "listing" ? { title: raw, company: "" } : splitTitle(raw, item.link);
  // JobStreet adds "Job in <city>", OnlineJobs.ph adds the posting number.
  const place = shownPlace || (kind === "listing" ? "" : (t.match(/ Job in (.+?)(?: at)?$/)?.[1] ?? ""));
  const title = kind === "listing" ? t : t.replace(/ Job in .+$/, "").replace(/ \d{6,}$/, "").trim();
  return {
    id: canonical(item.link),
    title,
    company,
    place,
    url: item.link,
    source: u.hostname.replace(/^www\./, ""),
    snippet: String(item.snippet ?? ""),
    date: item.date ? String(item.date) : "",
    ageDays: ageInDays(item.date, now),
    /** "posting" = one job; "listing" = a job board's search page; "page" = unsure, e.g. a careers page. */
    kind,
  };
}

/* ---------- Matching ---------- */

/** How much of the best-fitting target title is in a job title, 0 to 1. */
export function titleFit(jobTitle, titles) {
  const have = new Set(titleWords(jobTitle));
  return Math.max(0, ...titles.map((t) => {
    const want = titleWords(t);
    return want.length ? want.filter((w) => have.has(w)).length / want.length : 0;
  }));
}

/**
 * Keyword match from 0 to 100, with the parts that made it. For Google results it sees
 * only the title and the snippet, so a low score can also mean "the preview says little".
 */
export function scoreJob(job, { titles, skills = [], yearsExperience = null, country = "ph", city = "", remote = false }) {
  const text = `${job.title} ${job.place ?? ""} ${job.description || job.snippet}`;
  const matchedSkills = skills.filter((s) => hasTerm(text, s));
  const isRemote = !!job.facts?.setup.includes("remote") || /\b(remote|work from home|wfh|anywhere)\b/i.test(text);
  // The free boards were already filtered to jobs open to this country.
  const placeHit = !!job.facts || [city, COUNTRIES[country]?.name].filter(Boolean).some((p) => hasTerm(text, p));
  // in.linkedin.com = a job in India: for someone searching the Philippines, usually the wrong country.
  const jobCountry = job.source?.match(/^([a-z]{2})\.linkedin\.com$/)?.[1]?.replace("uk", "gb");
  const inUS = /, [A-Z]{2}$/.test(job.place ?? ""); // "McLean, VA"
  const elsewhere = ((!!jobCountry && jobCountry !== country) || (inUS && country !== "us" && country !== "ca")) && !placeHit;
  const age = job.ageDays;
  const parts = {
    title: Math.round(titleFit(job.title, titles) * 50),
    skills: Math.round((Math.min(matchedSkills.length, 4) / 4) * 30),
    location: elsewhere && !(remote && isRemote) ? -15 : remote ? (isRemote ? 10 : 0) : placeHit || jobCountry === country ? 10 : 0,
    fresh: age === null ? 3 : age <= 7 ? 10 : age <= 14 ? 7 : age <= 31 ? 4 : 0,
    level: 0,
  };
  const t = normalize(job.title);
  if (yearsExperience !== null) {
    if (yearsExperience < 3 && /\b(senior|lead|principal|staff|head|director|manager)\b/.test(t)) parts.level = -20;
    if (yearsExperience >= 5 && /\b(intern|internship|junior|entry|trainee)\b/.test(t)) parts.level = -20;
  }
  const score = Math.max(0, Math.min(100, Object.values(parts).reduce((a, b) => a + b, 0)));
  return { score, parts, matchedSkills, isRemote };
}

const sameJob = (j) => (j.company ? `${j.company}|${normalize(j.title)}`.toLowerCase().replace(/[^a-z0-9|]/g, "") : j.id);

/**
 * Runs the whole search: Google (Serper) and the free boards together → dedupe → score → sort (single postings first).
 * A failed source doesn't lose the others; it throws only when nothing worked.
 * @param {{source?: "all"|"google"|"free", key?: string, days?: number, maxQueries?: number, fetchImpl?: typeof fetch}} opts
 * @returns {Promise<{jobs: object[], queries: string[], creditsUsed: number, warnings: string[]}>}
 */
export async function findJobs(profile, { source = "all", key = "", days = 30, maxQueries = 9, fetchImpl = fetch }) {
  if (!profile.titles?.some((t) => t.trim())) throw new Error("Add at least one target job title.");
  const byId = new Map();
  const used = [];
  const warnings = new Set();
  let stop = false;
  let credits = 0;
  let firstError = null;
  let succeeded = 0;
  let siteFilters = true;
  const ask = async (q) => {
    const data = await serperSearch(q, { key, country: profile.country, days, fetchImpl });
    used.push(q);
    credits += Number(data.credits ?? 1);
    succeeded++;
    return data;
  };
  const run = async ({ q, plain }) => {
    if (stop) return;
    try {
      let data;
      try {
        data = await ask(siteFilters ? q : plain);
      } catch (e) {
        if (!(e instanceof SerperError) || e.kind !== "bad_query" || !siteFilters || q === plain) throw e;
        siteFilters = false;
        warnings.add("Your Serper plan rejected site filters, so results come from a general Google search.");
        data = await ask(plain);
      }
      for (const item of data.organic ?? []) {
        const job = toJob(item);
        if (job && !byId.has(job.id)) byId.set(job.id, job);
      }
    } catch (e) {
      firstError ??= e;
      warnings.add(e instanceof Error ? e.message : String(e));
      if (e instanceof SerperError && ["invalid_key", "quota", "unavailable"].includes(e.kind)) stop = true;
    }
  };
  // The first query goes alone, so a bad key costs one call. The rest run three at a time (plans limit requests per second).
  const google = async () => {
    if (source === "free") return;
    if (!key) {
      firstError = new SerperError("invalid_key", "Add a Serper API key to search Google.");
      warnings.add("Google was skipped because there is no Serper key, so jobs from LinkedIn, JobStreet and OnlineJobs.ph are missing.");
      return;
    }
    const [first, ...rest] = buildQueries({ ...profile, maxQueries });
    await run(first);
    for (let i = 0; i < rest.length; i += 3) await Promise.all(rest.slice(i, i + 3).map(run));
  };
  const free = async () => {
    if (source === "google") return [];
    const r = await searchFreeBoards(profile, { days, fetchImpl });
    if (r.failed.length < 3) succeeded++;
    else firstError ??= new SerperError("unavailable", "The free job boards did not answer. Try again in a few minutes.");
    if (r.failed.length) warnings.add(`No answer from ${r.failed.join(", ")}.`);
    return r.jobs;
  };
  const [freeJobs] = await Promise.all([free(), google()]);
  if (!succeeded && firstError) throw firstError;
  const rank = { posting: 0, page: 1, listing: 2 };
  // The free boards go first: when Google found the same job, theirs has the full description.
  const unique = new Map();
  for (const j of [...freeJobs, ...byId.values()]) if (!unique.has(sameJob(j))) unique.set(sameJob(j), j);
  const jobs = [...unique.values()]
    .map((j) => ({ ...j, ...scoreJob(j, profile) }))
    .filter((j) => j.parts.title > 0 || j.matchedSkills.length > 0)
    .sort((a, b) => rank[a.kind] - rank[b.kind] || b.score - a.score);
  return { jobs, queries: used, creditsUsed: credits, warnings: [...warnings] };
}
