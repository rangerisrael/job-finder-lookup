import test from "node:test";
import assert from "node:assert/strict";
import { activeCount, facets, filterJobs, NO_FILTERS, showsSalary } from "../lib/filters.mjs";

const job = (o) => ({ id: o.title, title: "", company: "", place: "", source: "ph.linkedin.com", snippet: "", score: 50, ageDays: 5, matchedSkills: [], ...o });
const jobs = [
  job({ title: "Senior React Developer", company: "Beta", score: 80, ageDays: 9, matchedSkills: ["React"], snippet: "Remote, full-time. ₱80,000 - ₱100,000" }),
  job({ title: "Junior Developer", company: "Acme", score: 60, ageDays: 1, matchedSkills: ["PHP"], snippet: "Hybrid setup, part-time", source: "ph.jobstreet.com" }),
  job({ title: "Web Developer", score: 40, ageDays: null }),
];
const run = (f, applied) => filterJobs(jobs, { ...NO_FILTERS, ...f }, applied).shown.map((j) => j.title);

test("facets come from the text, and silence is unknown", () => {
  const f = facets(jobs[0]);
  assert.deepEqual([f.setup, f.level, f.type, f.source], [["remote"], ["senior"], ["full"], ["linkedin.com"]]);
  assert.deepEqual(facets(jobs[2]).level, ["unknown"]);
  assert.deepEqual(facets(job({ title: "Internal Tools Developer" })).level, ["unknown"]);
  assert.equal(facets(job({ title: "x", source: "kalibrr.com" })).source[0], "kalibrr.com");
  assert.equal(facets(job({ title: "x", source: "jobs.lever.co" })).source[0], "lever.co");
});

test("any choice inside a group, all groups together", () => {
  assert.equal(run({ picked: { level: ["senior", "junior"] } }).length, 2);
  assert.deepEqual(run({ picked: { level: ["senior", "junior"], setup: ["hybrid"] } }), ["Junior Developer"]);
  assert.deepEqual(run({ picked: { level: ["unknown"] } }), ["Web Developer"]);
});

test("text, score, date, salary and applied", () => {
  assert.deepEqual(run({ text: "developer -react" }), ["Junior Developer", "Web Developer"]);
  assert.deepEqual(run({ minScore: 70 }), ["Senior React Developer"]);
  assert.deepEqual(run({ maxAge: 7 }), ["Junior Developer"]);
  assert.deepEqual(run({ salary: true }), ["Senior React Developer"]);
  assert.equal(run({ hideApplied: true }, new Set(["Web Developer"])).length, 2);
  assert.ok(!showsSalary(job({ snippet: "5 years of PHP, 24 days leave" })));
});

test("sorting", () => {
  assert.deepEqual(run({ sort: "newest" }), ["Junior Developer", "Senior React Developer", "Web Developer"]);
  assert.deepEqual(run({ sort: "company" }), ["Junior Developer", "Senior React Developer", "Web Developer"]);
});

test("a group's counts ignore its own choices but follow the others", () => {
  const { groups } = filterJobs(jobs, { ...NO_FILTERS, picked: { level: ["senior"] } });
  const count = (g, v) => groups.find((x) => x.id === g).options.find((o) => o.value === v).count;
  assert.equal(count("level", "junior"), 1);
  assert.equal(count("setup", "hybrid"), 0);
  assert.equal(activeCount({ ...NO_FILTERS, minScore: 45, picked: { level: ["senior", "mid"] } }), 3);
});
