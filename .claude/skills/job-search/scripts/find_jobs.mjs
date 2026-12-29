#!/usr/bin/env node
/**
 * Finds job openings through Serper (Google) and the free job boards, and saves them to output/jobs.json and output/jobs.md.
 *
 *   node find_jobs.mjs --titles "Full Stack Developer, React Developer" --skills "React, Node.js" \
 *     [--years 4] [--country ph] [--city Manila] [--remote] [--days 30] [--max-queries 9] [--source all|google|free]
 *   node find_jobs.mjs --read <job url>     prints one job's full description
 *
 * Key: SERPER_API_KEY from the environment or job-finder-app/.env.local.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { COUNTRIES, findJobs } from "../../../../job-finder-app/lib/jobs.mjs";
import { readJob } from "../../../../job-finder-app/lib/jobDetails.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const envFile = join(root, "job-finder-app/.env.local");
if (!process.env.SERPER_API_KEY && existsSync(envFile)) process.loadEnvFile(envFile);
const key = process.env.SERPER_API_KEY ?? "";

const list = (s) => (s ?? "").split(",").map((x) => x.trim()).filter(Boolean);
const cell = (s) => String(s ?? "").replace(/\|/g, "/").replace(/[\r\n]+/g, " ").replace(/[[\]]/g, "");

async function main() {
  const { values: a } = parseArgs({
    options: {
      titles: { type: "string" }, skills: { type: "string" }, years: { type: "string" }, country: { type: "string", default: "ph" },
      city: { type: "string", default: "" }, remote: { type: "boolean", default: false }, days: { type: "string", default: "30" },
      "max-queries": { type: "string", default: "9" }, source: { type: "string", default: "all" }, read: { type: "string" },
    },
  });
  if (a.read) {
    const d = await readJob(a.read, { key });
    console.log(`[${d.via}, ${d.creditsUsed} credits]\n\n${d.text}`);
    return;
  }
  if (!["all", "google", "free"].includes(a.source)) throw new Error("--source must be all, google or free");
  if (!key && a.source === "google") throw new Error("No SERPER_API_KEY. Put it in job-finder-app/.env.local (see .env.example).");
  if (!Object.hasOwn(COUNTRIES, a.country)) throw new Error(`--country must be one of: ${Object.keys(COUNTRIES).join(", ")}`);
  const profile = { titles: list(a.titles), skills: list(a.skills), yearsExperience: a.years ? Number(a.years) : null, country: a.country, city: a.city, remote: a.remote };
  const r = await findJobs(profile, { key, source: a.source, days: Number(a.days), maxQueries: Number(a["max-queries"]) });
  const out = join(root, "output");
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "jobs.json"), JSON.stringify({ searchedAt: new Date().toISOString(), profile, ...r }, null, 2));
  const jobs = r.jobs.filter((j) => j.kind !== "listing");
  const rows = jobs.map((j, i) => `| ${i + 1} | ${j.score} | [${cell(j.title)}](${j.url}) | ${cell(j.company)} | ${j.source} | ${cell(j.date)} | ${cell(j.matchedSkills.join(", "))} |`);
  const boards = r.jobs.filter((j) => j.kind === "listing").map((j) => `- [${cell(j.title)}](${j.url})`);
  const md = ["| # | Match | Job | Company | Source | Posted | Skills seen |", "|---|---|---|---|---|---|---|", ...rows, ...(boards.length ? ["", "Job board search pages:", ...boards] : [])].join("\n");
  writeFileSync(join(out, "jobs.md"), `# Jobs found ${new Date().toISOString().slice(0, 10)}\n\n${md}\n`);
  console.log(`${jobs.length} jobs, ${r.creditsUsed} credits used. Saved to output/jobs.md and output/jobs.json`);
  for (const w of r.warnings) console.log(`Warning: ${w}`);
  for (const [i, j] of jobs.slice(0, 15).entries()) console.log(`${i + 1}. [${j.score}] ${j.title}${j.company ? ` - ${j.company}` : ""} (${j.source}, ${j.date || "no date"})\n   ${j.url}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
