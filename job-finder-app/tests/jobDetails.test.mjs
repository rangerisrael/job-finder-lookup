import test from "node:test";
import assert from "node:assert/strict";
import { canReadDetails, htmlToText, readJob } from "../lib/jobDetails.mjs";

test("sites that forbid scraping are never fetched", async () => {
  for (const u of ["https://ph.linkedin.com/jobs/view/1", "https://ph.indeed.com/viewjob?jk=1", "https://ph.jobstreet.com/job/1", "https://www.seek.com.au/job/1", "https://www.foundit.com.ph/job/1", "https://www.foundit.in/job/1", "file:///etc/passwd", "nope"]) assert.equal(canReadDetails(u), false, u);
  let calls = 0;
  await assert.rejects(readJob("https://www.linkedin.com/jobs/view/1", { key: "k", fetchImpl: async () => calls++ }));
  assert.equal(calls, 0);
});

test("htmlToText handles encoded HTML and lists", () => {
  assert.equal(htmlToText("&lt;p&gt;Hi &amp;amp; bye&lt;/p&gt;&lt;ul&gt;&lt;li&gt;React&lt;/li&gt;&lt;/ul&gt;"), "Hi & bye\n\n• React");
});

test("job board API first, scrape as the fallback", async () => {
  const seen = [];
  const fetchImpl = async (u) => {
    seen.push(u);
    if (u.includes("greenhouse")) return new Response("{}", { status: 404 });
    return new Response(JSON.stringify({ text: "x".repeat(300), credits: 2 }));
  };
  const r = await readJob("https://boards.greenhouse.io/acme/jobs/12", { key: "k", fetchImpl });
  assert.equal(r.via, "Serper scrape");
  assert.equal(r.creditsUsed, 2);
  assert.match(seen[0], /boards-api\.greenhouse\.io\/v1\/boards\/acme\/jobs\/12/);
});
