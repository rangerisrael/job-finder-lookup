// Free job APIs: no key, no credits, remote jobs only. Each asks for a link back to its own page and a
// mention of its name, which the job card gives. They get job titles and a country, nothing else.
import { htmlToText } from "./jobDetails.mjs";
import { ageInDays, titleFit } from "./jobs.mjs";

const MAX_DESCRIPTION = 8_000;
const WORLD = "anywhere|worldwide|world ?wide|all locations|global";

/** How each board names a country, and the regions that include it. */
const REACH = {
  ph: { geo: "philippines", names: "philippines|asia|apac|southeast asia" },
  us: { geo: "usa", names: "usa?|u\\.s\\.?|united states|north america" },
  gb: { geo: "uk", names: "uk|united kingdom|europe|emea" },
  ca: { geo: "canada", names: "canada|north america" },
  au: { geo: "australia", names: "australia|oceania|apac" },
  sg: { geo: "singapore", names: "singapore|asia|apac|southeast asia" },
  in: { geo: "india", names: "india|asia|apac" },
  ae: { geo: "", names: "united arab emirates|uae|emea|middle east" },
};

/** Can someone in `country` take a job open to `where`? An empty `where` is not a yes. */
export const openTo = (where, country) => new RegExp(`\\b(${WORLD}|${REACH[country]?.names ?? country})(?![a-z])`, "i").test(where);

/** Jobicy and RemoteOK give their newest jobs whatever you search, so one answer serves many searches. */
const recent = new Map();
async function getJson(url, fetchImpl, keepMs = 0) {
  const hit = recent.get(url);
  if (hit && Date.now() - hit.at < keepMs) return hit.data;
  const res = await fetchImpl(url, { headers: { "User-Agent": "job-finder/0.1" }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`${res.status}`);
  const data = await res.json();
  if (keepMs) recent.set(url, { at: Date.now(), data });
  return data;
}
const KEEP = 15 * 60_000;

/** RemoteOK sends some UTF-8 text encoded twice ("â\x80\x99" for ’). */
export function fixEncoding(s) {
  if (!/[\u00c2-\u00f4][\u0080-\u00bf]/.test(s) || /[^\u0000-\u00ff]/.test(s)) return s;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(s, (c) => c.charCodeAt(0)));
  } catch {
    return s;
  }
}

const LEVELS = [["intern", /intern/i], ["junior", /entry|junior/i], ["mid", /mid/i], ["senior", /senior/i], ["lead", /manager|director|executive|lead/i]];
const levelsOf = (list) => LEVELS.filter(([, re]) => list.some((l) => re.test(l))).map(([id]) => id);
const typeOf = (s) => (/part/i.test(s) ? ["part"] : /contract|freelance|temporary/i.test(s) ? ["contract"] : /full/i.test(s) ? ["full"] : []);

export function salaryText(min, max, currency, period) {
  const n = (v) => Number(v).toLocaleString("en-US");
  if (!(Number(min) > 0) && !(Number(max) > 0)) return "";
  const amount = Number(min) > 0 && Number(max) > 0 && Number(min) !== Number(max) ? `${n(min)} - ${n(max)}` : n(Number(min) > 0 ? min : max);
  const per = { annual: "year", yearly: "year", monthly: "month", hourly: "hour", weekly: "week", daily: "day" }[period] ?? period;
  return [currency, amount, per && `a ${per}`].filter(Boolean).join(" ").replace("a hour", "an hour");
}

function makeJob({ title, company, url, html, posted, place, level = [], type = [], salary = "" }) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || !title) return null;
  const description = htmlToText(html ?? "").slice(0, MAX_DESCRIPTION);
  const at = new Date(posted);
  const known = !Number.isNaN(at.getTime());
  return {
    id: `${u.hostname}${u.pathname}`.toLowerCase(),
    title,
    company: company ?? "",
    place,
    url,
    source: u.hostname.replace(/^www\./, ""),
    snippet: description.replace(/\s+/g, " ").slice(0, 220).replace(/\s\S*$/, " …"),
    date: known ? at.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "",
    ageDays: known ? ageInDays(at.toISOString()) : null,
    kind: "posting",
    description,
    salary,
    /** What the board states outright, so the filters needn't read it from the text. */
    facts: { setup: ["remote"], ...(level.length ? { level } : {}), ...(type.length ? { type } : {}) },
  };
}

const BOARDS = {
  Himalayas: async ({ titles, country }, fetchImpl) => {
    const pages = await Promise.all(
      titles.map((t) => getJson(`https://himalayas.app/jobs/api/search?q=${encodeURIComponent(t)}&country=${country.toUpperCase()}&sort=recent`, fetchImpl, KEEP)),
    );
    return pages.flatMap((p) => p.jobs ?? []).map((j) => {
      const only = j.locationRestrictions ?? [];
      return makeJob({
        title: j.title, company: j.companyName, url: j.applicationLink, html: j.description, posted: j.pubDate * 1000,
        place: !only.length ? "Remote, worldwide" : only.length <= 3 ? `Remote, ${only.join(", ")}` : `Remote, ${only.length} countries`,
        level: levelsOf(j.seniority ?? []), type: typeOf(j.employmentType ?? ""), salary: salaryText(j.minSalary, j.maxSalary, j.currency, j.salaryPeriod),
      });
    });
  },
  Jobicy: async ({ country }, fetchImpl) => {
    const geo = REACH[country]?.geo;
    const d = await getJson(`https://jobicy.com/api/v2/remote-jobs?count=50${geo ? `&geo=${geo}` : ""}`, fetchImpl, KEEP);
    return (d.jobs ?? []).filter((j) => openTo(j.jobGeo ?? "", country)).map((j) =>
      makeJob({
        title: htmlToText(j.jobTitle ?? ""), company: htmlToText(j.companyName ?? ""), url: j.url, html: j.jobDescription, posted: j.pubDate,
        place: `Remote, ${j.jobGeo.replace(/\s+/g, " ").slice(0, 60)}`,
        level: levelsOf([j.jobLevel ?? ""]), type: typeOf(String(j.jobType ?? "")), salary: salaryText(j.salaryMin, j.salaryMax, j.salaryCurrency, j.salaryPeriod),
      }),
    );
  },
  RemoteOK: async ({ country }, fetchImpl) => {
    const list = await getJson("https://remoteok.com/api", fetchImpl, KEEP);
    return list.filter((j) => j.position && openTo(j.location ?? "", country)).map((j) =>
      makeJob({
        title: fixEncoding(j.position), company: fixEncoding(j.company ?? ""), url: j.url, html: fixEncoding(j.description ?? ""), posted: j.date,
        place: `Remote, ${fixEncoding(j.location)}`, salary: salaryText(j.salary_min, j.salary_max, "USD", "annual"),
      }),
    );
  },
};

/**
 * Remote jobs from the free boards that fit one of the titles and are open to the country.
 * @returns {Promise<{jobs: object[], failed: string[]}>} `failed` names the boards that didn't answer
 */
export async function searchFreeBoards({ titles, country = "ph" }, { days = 30, fetchImpl = fetch } = {}) {
  const wanted = titles.map((t) => t.trim()).filter(Boolean).slice(0, 3);
  const names = Object.keys(BOARDS);
  const done = await Promise.allSettled(names.map((n) => BOARDS[n]({ titles: wanted, country }, fetchImpl)));
  const jobs = done.flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    // More than half of the title's words, or "Web Developer" would bring in every developer job.
    .filter((j) => j && titleFit(j.title, wanted) > 0.5 && (j.ageDays === null || j.ageDays <= days));
  return { jobs, failed: names.filter((_, i) => done[i].status === "rejected") };
}
