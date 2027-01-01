import test from "node:test";
import assert from "node:assert/strict";
import { findEmails, MAILBOXES, templateEmail } from "../lib/applyEmail.mjs";

test("findEmails puts hiring addresses first and drops ones not for applying", () => {
  const text = "Ask maria@acme.ph. Send your CV to Careers@acme.ph, or careers@acme.ph. noreply@acme.ph privacy@acme.ph accommodations@acme.ph logo@2x.png";
  assert.deepEqual(findEmails(text), ["careers@acme.ph", "maria@acme.ph"]);
  assert.deepEqual(findEmails("Apply on our website."), []);
});

test("templateEmail leaves out what the resume doesn't say", () => {
  const job = { title: "Web Developer", company: "" };
  const bare = templateEmail({ name: "", headline: "", yearsExperience: null }, job, []);
  assert.equal(bare.subject, "Application for Web Developer");
  assert.doesNotMatch(bare.body, /null|undefined|experience|skills| at /);
  const full = templateEmail({ name: "Ana Cruz", headline: "Frontend developer", yearsExperience: 1 }, { ...job, company: "Acme" }, ["React"]);
  assert.match(full.body, /at Acme\.[\s\S]*1 year of experience[\s\S]*React[\s\S]*Ana Cruz$/);
});

test("links keep special characters and line breaks", () => {
  const mail = { to: " hr@acme.ph ", subject: "R&D #1", body: "Hi,\n\n50% + more" };
  for (const id of ["gmail", "outlook", "office", "yahoo"]) {
    const p = new URL(MAILBOXES[id].url(mail)).searchParams;
    assert.deepEqual([p.get("to"), p.get(id === "gmail" ? "su" : "subject"), p.get("body")], ["hr@acme.ph", mail.subject, mail.body], id);
  }
  assert.equal(MAILBOXES.app.url(mail), "mailto:hr@acme.ph?subject=R%26D%20%231&body=Hi%2C%0D%0A%0D%0A50%25%20%2B%20more");
});
