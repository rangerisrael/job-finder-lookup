import test from "node:test";
import assert from "node:assert/strict";
import { ageInDays, buildQueries, findJobs, hasTerm, scoreJob, SerperError, toJob } from "../lib/jobs.mjs";

const profile = { titles: ["Full Stack Developer", "React Developer"], skills: ["React", "Node.js", "C#"], yearsExperience: 4, country: "ph", city: "", remote: false };
const reply = (status, body) => new Response(JSON.stringify(body), { status });

test("hasTerm matches whole names only", () => {
  assert.ok(hasTerm("Uses C# and .NET", "C#"));
  assert.ok(hasTerm("We use Next.js.", "Next.js"));
  assert.ok(!hasTerm("JavaScript role", "Java"));
  assert.ok(!hasTerm("ready to go live", "Go"));
  assert.ok(hasTerm("Go, Rust", "Go"));
});

test("queries cover each title and stay within the credit budget", () => {
  const qs = buildQueries({ ...profile, maxQueries: 4 });
  assert.equal(qs.length, 4);
  assert.match(qs[0].q, /^Full Stack Developer Philippines site:linkedin/);
  assert.match(qs[1].q, /^React Developer/);
  assert.ok(qs.every((x) => !x.plain.includes("site:")));
});

test("a US job ranks below a local one", () => {
  const at = (place, host) => toJob({ title: `Full Stack Developer at Acme — ${place}`, link: `https://${host}.linkedin.com/jobs/view/1` });
  assert.equal(at("McLean, VA", "www").company, "Acme");
  assert.ok(scoreJob(at("McLean, VA", "www"), profile).score < scoreJob(at("Manila", "ph"), profile).score - 20);
});

test("toJob reads titles, tells postings from listings, drops non-jobs", () => {
  const li = toJob({ title: "Acme hiring React Developer in Manila | LinkedIn", link: "https://ph.linkedin.com/jobs/view/react-1?trk=x" });
  assert.deepEqual([li.title, li.company, li.kind], ["React Developer", "Acme", "posting"]);
  const fil = toJob({ title: "Full Stack Engineer sa Ryvo — Manila", link: "https://ph.linkedin.com/jobs/view/a-2" });
  assert.deepEqual([fil.title, fil.company], ["Full Stack Engineer", "Ryvo"]);
  assert.equal(toJob({ title: "React Developer Job in Pasig City", link: "https://ph.jobstreet.com/job/9" }).title, "React Developer");
  assert.equal(toJob({ title: "React Developer Job in Pasig City", link: "https://ph.jobstreet.com/job/9" }).place, "Pasig City");
  assert.equal(toJob({ title: "Developer Job in Metro Manila at ...", link: "https://ph.jobstreet.com/job/8" }).place, "Metro Manila");
  const gh = toJob({ title: "Job Application for Senior Engineer at GitLab", link: "https://job-boards.greenhouse.io/gitlab/jobs/123" });
  assert.deepEqual([gh.title, gh.company, gh.kind], ["Senior Engineer", "GitLab", "posting"]);
  assert.equal(toJob({ title: "1,200 React Developer jobs in Manila", link: "https://ph.indeed.com/q-react-jobs.html" }).kind, "listing");
  assert.equal(toJob({ title: "React Developer Salary in Manila", link: "https://a.com/x" }), null);
  assert.equal(toJob({ title: "React jobs", link: "https://www.reddit.com/r/x" }), null);
  assert.equal(toJob({ title: "React Developer", link: "https://www.google.com/goto?url=x" }), null);
  assert.equal(toJob({ title: "React Developer", link: "javascript:alert(1)" }), null);
});

test("ageInDays", () => {
  const now = Date.parse("2026-12-29T00:00:00Z");
  assert.equal(ageInDays("3 days ago", now), 3);
  assert.equal(ageInDays("5 hours ago", now), 0);
  assert.equal(ageInDays("2 weeks ago", now), 14);
  assert.equal(ageInDays("", now), null);
});

test("a fitting job outscores an unrelated or wrong-level one", () => {
  const job = (title, snippet = "") => ({ title, snippet, ageDays: 2 });
  const good = scoreJob(job("Fullstack Engineer", "React and Node.js, Philippines"), profile);
  assert.deepEqual(good.matchedSkills, ["React", "Node.js"]);
  assert.ok(good.score > 80);
  assert.ok(good.score > scoreJob(job("Accountant"), profile).score);
  const junior = { ...profile, yearsExperience: 1 };
  assert.ok(scoreJob(job("Senior React Developer"), junior).score < scoreJob(job("React Developer"), junior).score);
});

test("findJobs dedupes across hosts and sends only titles and place", async () => {
  const sent = [];
  const fetchImpl = async (_url, init) => {
    sent.push(JSON.parse(init.body));
    return reply(200, { credits: 1, organic: [
      { title: "Acme hiring React Developer | LinkedIn", link: `https://${sent.length % 2 ? "ph" : "www"}.linkedin.com/jobs/view/1?trk=${sent.length}` },
    ] });
  };
  const r = await findJobs({ ...profile, name: "Secret Person" }, { source: "google", key: "k", fetchImpl });
  assert.equal(r.jobs.length, 1);
  assert.equal(r.creditsUsed, 6);
  assert.ok(!JSON.stringify(sent).includes("Secret"));
});

test("rejected site filters fall back to plain queries", async () => {
  let rejected = 0;
  const fetchImpl = async (_u, init) => {
    if (JSON.parse(init.body).q.includes("site:")) return rejected++, reply(400, { message: "Query not allowed" });
    return reply(200, { organic: [{ title: "React Developer at Acme", link: "https://acme.com/careers/1" }] });
  };
  const r = await findJobs(profile, { source: "google", key: "k", fetchImpl });
  assert.equal(rejected, 1);
  assert.equal(r.jobs[0].company, "Acme");
  assert.equal(r.warnings.length, 1);
});

test("a bad key stops after one call; no credits is reported as quota", async () => {
  let calls = 0;
  await assert.rejects(findJobs(profile, { source: "google", key: "k", fetchImpl: async () => (calls++, reply(403, { message: "Unauthorized." })) }), (e) => e instanceof SerperError && e.kind === "invalid_key");
  assert.equal(calls, 1);
  await assert.rejects(findJobs(profile, { source: "google", key: "k", fetchImpl: async () => reply(400, { message: "Not enough credits" }) }), (e) => e.kind === "quota");
});
