import test from "node:test";
import assert from "node:assert/strict";
import { emailPrompt, findJobsPrompt } from "../lib/claudePrompts.mjs";

test("emailPrompt carries the job and the resume", () => {
  const p = emailPrompt("Ana Cruz, React", { title: "Web Developer", company: "Acme" }, "Needs React.");
  assert.match(p, /JOB: Web Developer at Acme\nNeeds React\.[\s\S]*MY RESUME:\nAna Cruz, React$/);
});

test("findJobsPrompt carries the search, with or without the resume's text", () => {
  const search = { titles: ["Web Developer", "React Developer"], country: "Philippines", city: "Manila", remote: false, days: 7, resume: "Ana Cruz, React", connectUrl: "https://x.ph/connect" };
  const p = findJobsPrompt(search);
  for (const t of ["Web Developer, React Developer", "Manila, Philippines", "last 7 days", "https://x.ph/connect", "Indeed"]) assert.ok(p.includes(t), t);
  assert.match(p, /MY RESUME:\nAna Cruz, React$/);
  const bare = findJobsPrompt({ ...search, titles: [], remote: true, resume: "" });
  assert.match(bare, /my attached resume[\s\S]*choose the 2 or 3[\s\S]*Remote jobs only/);
  assert.doesNotMatch(bare, /MY RESUME|Indeed/);
});
