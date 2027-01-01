// Filters for the jobs found. Pure functions, run in the browser: filtering costs no Serper credits.
// Facts come from the job board when it states them, else from the title and Google preview. What they don't say is "unknown", never a guess.
import { hasTerm } from "./jobs.mjs";

export const UNKNOWN = "unknown";

/** Checkbox groups, in display order. Groups without `options` list the values found in the results. */
export const GROUPS = [
  { id: "setup", label: "Work setup", options: { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" } },
  { id: "level", label: "Experience level", options: { intern: "Internship", junior: "Entry or junior", mid: "Mid-level", senior: "Senior", lead: "Lead or manager" } },
  { id: "type", label: "Job type", options: { full: "Full-time", part: "Part-time", contract: "Contract or freelance" } },
  { id: "skills", label: "Your skills" },
  { id: "place", label: "Location" },
  { id: "company", label: "Company" },
  { id: "source", label: "Website" },
];

/** @type {import("./types").JobFilters} */
export const NO_FILTERS = { text: "", minScore: 0, maxAge: 0, salary: false, hideApplied: false, picked: {}, sort: "match" };

const first = (rules, text) => rules.find(([, re]) => re.test(text))?.[0] ?? UNKNOWN;

/** What a job says about itself: group id → values. */
export function facets(job) {
  const title = job.title;
  const all = `${title} ${job.snippet}`;
  const level = first(
    [
      ["intern", /\b(intern|internship|ojt)\b/i],
      ["lead", /\b(lead|manager|head|director|principal|staff|chief|vp)\b/i],
      ["senior", /\b(senior|sr\.?)(?![a-z])/i],
      ["mid", /\bmid(dle|[\s-]?level)?\b/i],
      ["junior", /\b(junior|jr\.?|entry[\s-]?level|trainee|fresh grad(uate)?s?|associate)(?![a-z])/i],
    ],
    title,
  );
  const found = {
    setup: [first([["hybrid", /\bhybrid\b/i], ["remote", /\b(remote|work from home|wfh|home[\s-]?based|work from anywhere)\b/i], ["onsite", /\b(on[\s-]?site|in[\s-]office|office[\s-]based)\b/i]], all)],
    level: [level !== UNKNOWN ? level : /\b(entry[\s-]level|fresh grad(uate)?s?)\b/i.test(job.snippet) ? "junior" : UNKNOWN],
    type: [first([["part", /\bpart[\s-]?time\b/i], ["contract", /\b(contract(or|ual)?|freelance|project[\s-]based|temporary)\b/i], ["full", /\bfull[\s-]?time\b/i]], all)],
    skills: job.matchedSkills.length ? job.matchedSkills : [UNKNOWN],
    place: [job.place || UNKNOWN],
    company: [job.company || UNKNOWN],
    // ph.linkedin.com and www.linkedin.com are one website to the reader.
    source: [job.source.replace(/^(?:[a-z]{2}|jobs|boards|job-boards)\.(?=[^.]+\.)/, "")],
  };
  return { ...found, ...job.facts };
}

/** True when the preview shows an amount of money, e.g. "₱50,000 - ₱80,000" or "PHP 40k". */
export const showsSalary = (job) => !!job.salary || /(?:[₱$£€₹]|\b(?:php|usd|sgd|aud|cad|gbp|aed|inr)\b)\s?\d/i.test(job.snippet);

const inText = (job, q) => {
  const hay = `${job.title} ${job.company} ${job.place} ${job.snippet} ${job.matchedSkills.join(" ")}`.toLowerCase();
  // Every word must appear; a word starting with "-" must not.
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => (w.length > 1 && w[0] === "-" ? !hay.includes(w.slice(1)) : hay.includes(w) || hasTerm(hay, w)));
};

/** @param {string} [skip] group to leave out, used for counting that group's own options */
function passes(job, fc, f, applied, skip) {
  if (f.text && !inText(job, f.text)) return false;
  if (job.score < f.minScore) return false;
  if (f.maxAge && (job.ageDays === null || job.ageDays > f.maxAge)) return false;
  if (f.salary && !showsSalary(job)) return false;
  if (f.hideApplied && applied.has(job.id)) return false;
  return GROUPS.every(({ id }) => id === skip || !f.picked[id]?.length || fc[id].some((v) => f.picked[id].includes(v)));
}

/**
 * Any choice within a group, all groups together.
 * @param {Set<string>} applied ids of jobs marked as applied
 * @param {import("./types").Job[]} jobs
 * @param {import("./types").JobFilters} f
 * @returns {{shown: import("./types").Job[], groups: {id: string, label: string, options: {value: string, label: string, count: number}[]}[]}} matching jobs in order, and how many jobs each option would show
 */
export function filterJobs(jobs, f, applied = new Set()) {
  const withFacets = jobs.map((job) => ({ job, fc: facets(job) }));
  const shown = withFacets.filter(({ job, fc }) => passes(job, fc, f, applied)).map((x) => x.job);
  const age = (j) => j.ageDays ?? Infinity;
  if (f.sort === "newest") shown.sort((a, b) => (age(a) === age(b) ? b.score - a.score : age(a) - age(b)));
  else if (f.sort === "company") shown.sort((a, b) => (!a.company ? 1 : 0) - (!b.company ? 1 : 0) || a.company.localeCompare(b.company));
  else if (f.sort !== "saved") shown.sort((a, b) => b.score - a.score);

  const groups = GROUPS.map(({ id, label, options }) => {
    const present = new Set(withFacets.flatMap(({ fc }) => fc[id]));
    const count = new Map();
    for (const { job, fc } of withFacets) if (passes(job, fc, f, applied, id)) for (const v of fc[id]) count.set(v, (count.get(v) ?? 0) + 1);
    const known = options ? Object.keys(options).filter((v) => present.has(v)) : [...present].filter((v) => v !== UNKNOWN);
    // Order by how common a value is overall, so options don't jump around while you click.
    const total = (v) => withFacets.filter(({ fc }) => fc[id].includes(v)).length;
    if (!options) known.sort((a, b) => total(b) - total(a) || a.localeCompare(b));
    if (known.length && present.has(UNKNOWN)) known.push(UNKNOWN);
    return { id, label, options: known.map((v) => ({ value: v, label: optionLabel(id, v), count: count.get(v) ?? 0 })) };
  }).filter((g) => g.options.length > 1);
  return { shown, groups };
}

export const optionLabel = (group, v) => (v === UNKNOWN ? (group === "skills" ? "None seen" : "Not stated") : (GROUPS.find((g) => g.id === group)?.options?.[v] ?? v));

/** How many filters are on (sorting isn't one). */
export const activeCount = (f) =>
  (f.text ? 1 : 0) + (f.minScore ? 1 : 0) + (f.maxAge ? 1 : 0) + (f.salary ? 1 : 0) + (f.hideApplied ? 1 : 0) + Object.values(f.picked).reduce((n, v) => n + v.length, 0);
