import test from "node:test";
import assert from "node:assert/strict";
import { MOCKMATE_URL, practiceUrl } from "../lib/mockmate.mjs";

const job = { title: "Senior C# & React Developer", company: "Müller #1", place: "", source: "x.com", snippet: "preview", matchedSkills: [] };
const read = (url) => JSON.parse(new URLSearchParams(new URL(url).hash.slice(1)).get("job"));

test("the job survives the trip, after the #", () => {
  const url = practiceUrl(job, "100% remote + bonus\n& more");
  assert.ok(url.startsWith(MOCKMATE_URL + "#job="));
  assert.equal(new URL(url).search, "");
  assert.deepEqual(read(url), { role: job.title, company: "Müller #1", level: "senior", description: "100% remote + bonus\n& more" });
});

test("no level is sent when the job doesn't state one, and the preview is the fallback", () => {
  assert.deepEqual(read(practiceUrl({ ...job, title: "Developer" })), { role: "Developer", company: "Müller #1", description: "preview" });
});
