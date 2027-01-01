import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { createServer } from "../mcp/tools.mjs";

test("the MCP server starts and its offline tools work", async () => {
  const dir = await mkdtemp(join(tmpdir(), "jobmate-"));
  const client = new Client({ name: "test", version: "1" });
  try {
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("../mcp/server.mjs", import.meta.url))] }));
    const call = (name, args) => client.callTool({ name, arguments: args });
    assert.deepEqual((await client.listTools()).tools.map((t) => t.name).sort(), ["draft_email", "read_job", "read_resume", "search_jobs"]);

    const link = new URL((await call("draft_email", { to: "hr@acme.ph", subject: "R&D", body: "Hi,\n\nAna", mailbox: "outlook" })).content[0].text);
    assert.equal(link.hostname, "outlook.live.com");
    assert.equal(link.searchParams.get("body"), "Hi,\n\nAna");
    assert.equal((await call("draft_email", { to: "not an address", subject: "a", body: "b" })).isError, true);

    const blocked = await call("read_job", { url: "https://www.linkedin.com/jobs/view/1" });
    assert.equal(blocked.isError, true);
    assert.match(blocked.content[0].text, /does not allow/);

    const resume = join(dir, "resume.txt");
    await writeFile(resume, "Ana Cruz, Frontend Developer. ".repeat(4));
    assert.match((await call("read_resume", { path: resume })).content[0].text, /^Ana Cruz/);
    assert.equal((await call("read_resume", { path: join(dir, ".env") })).isError, true);
  } finally {
    await client.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test("the online server offers nothing that costs the owner or reads files, and can refuse searches", async () => {
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test", version: "1" });
  const server = createServer({
    online: true,
    beforeSearch: () => {
      throw new Error("busy");
    },
  });
  await Promise.all([server.connect(b), client.connect(a)]);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ["draft_email", "search_jobs"]);
  assert.equal("source" in tools.find((t) => t.name === "search_jobs").inputSchema.properties, false);
  const r = await client.callTool({ name: "search_jobs", arguments: { titles: ["Developer"], source: "google" } });
  assert.equal(r.isError, true);
  assert.match(r.content[0].text, /busy/);
  await client.close();
});
