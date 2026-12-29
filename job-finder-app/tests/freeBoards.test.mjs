import test from "node:test";
import assert from "node:assert/strict";
import { fixEncoding, openTo, salaryText } from "../lib/freeBoards.mjs";
import { facets, showsSalary } from "../lib/filters.mjs";
import { findJobs } from "../lib/jobs.mjs";

const now = new Date().toISOString();
const old = "2020-01-01T00:00:00Z";
const him = (o) => ({ title: "Full Stack Developer", companyName: "Acme", applicationLink: "https://himalayas.app/companies/acme/jobs/fs", description: "<p>React and Node.js</p>", pubDate: Date.now() / 1000, locationRestrictions: ["Philippines"], seniority: ["Senior"], employmentType: "Full Time", minSalary: 80000, maxSalary: 100000, currency: "PHP", salaryPeriod: "monthly", ...o });
const DATA = {
  himalayas: { jobs: [him({}), him({ title: "Accountant", applicationLink: "https://himalayas.app/x" })] },
  jobicy: { jobs: [{ jobTitle: "Full Stack Developer", companyName: "US Co", url: "https://jobicy.com/jobs/1", jobGeo: "USA", pubDate: now }, { jobTitle: "Full Stack Developer &#8211; APAC", companyName: "Beta", url: "https://jobicy.com/jobs/2", jobGeo: "APAC", jobLevel: "Any", jobType: ["Contract"], pubDate: now }] },
  remoteok: [{ legal: "x" }, { position: "Full Stack Developer", company: "Old", url: "https://remoteok.com/1", location: "Worldwide", date: old }, { position: "Full Stack Developer", company: "NoPlace", url: "https://remoteok.com/2", location: "", date: now }],
};
const serper = { organic: [{ title: "Acme hiring Full-Stack Developer in Manila | LinkedIn", link: "https://ph.linkedin.com/jobs/view/1" }, { title: "Gamma hiring Full Stack Developer | LinkedIn", link: "https://ph.linkedin.com/jobs/view/2" }] };
const calls = [];
const fetchImpl = async (u) => {
  calls.push(u);
  if (u.includes("serper")) return new Response(JSON.stringify(serper));
  return new Response(JSON.stringify(DATA[Object.keys(DATA).find((k) => u.includes(k))]));
};
const profile = { titles: ["Full Stack Developer"], skills: ["React"], country: "ph" };

test("free boards: fits the title, open to the country, recent, and no Serper call", async () => {
  const r = await findJobs(profile, { source: "free", fetchImpl });
  assert.deepEqual(r.jobs.map((j) => j.company).sort(), ["Acme", "Beta"]);
  assert.equal(r.creditsUsed, 0);
  assert.ok(!calls.some((u) => u.includes("serper")));
  const acme = r.jobs.find((j) => j.company === "Acme");
  assert.equal(acme.salary, "PHP 80,000 - 100,000 a month");
  assert.deepEqual([facets(acme).setup, facets(acme).level, facets(acme).type, showsSalary(acme)], [["remote"], ["senior"], ["full"], true]);
  assert.deepEqual(acme.matchedSkills, ["React"]);
  assert.equal(r.jobs.find((j) => j.company === "Beta").title, "Full Stack Developer – APAC");
});

test("both: merged, and the copy with the full description wins", async () => {
  const r = await findJobs(profile, { source: "all", key: "k", fetchImpl });
  assert.deepEqual(r.jobs.map((j) => j.company).sort(), ["Acme", "Beta", "Gamma"]);
  assert.match(r.jobs.find((j) => j.company === "Acme").url, /himalayas/);
});

test("both, without a key or with Serper failing, still gives the free jobs and says what is missing", async () => {
  const noKey = await findJobs(profile, { source: "all", fetchImpl });
  assert.equal(noKey.jobs.length, 2);
  assert.match(noKey.warnings[0], /no Serper key/);
  const bad = await findJobs(profile, { source: "all", key: "k", fetchImpl: async (u) => (u.includes("serper") ? new Response("{}", { status: 403 }) : fetchImpl(u)) });
  assert.equal(bad.jobs.length, 2);
  assert.match(bad.warnings[0], /rejected the API key/);
});

test("google only never calls the free boards", async () => {
  calls.length = 0;
  await findJobs(profile, { source: "google", key: "k", fetchImpl });
  assert.ok(calls.length && calls.every((u) => u.includes("serper")));
});

test("helpers", () => {
  assert.ok(openTo("Worldwide", "ph") && openTo("US Only", "us") && openTo("APAC,  EMEA", "ph"));
  assert.ok(!openTo("US Only", "ph") && !openTo("", "ph") && !openTo("Ukraine", "gb"));
  assert.equal(fixEncoding("We\u00e2\u0080\u0099re"), "We’re");
  assert.equal(fixEncoding("Café"), "Café");
  assert.equal(salaryText(null, null, "USD", "annual"), "");
  assert.equal(salaryText(10, 10, "USD", "hourly"), "USD 10 an hour");
});
