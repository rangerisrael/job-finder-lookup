// JobMate as a local MCP server: gives Claude the app's job search, so Claude does the thinking and no AI key is needed.
// Claude Code starts it from .mcp.json. It runs on this computer, over stdin and stdout, so never print to stdout here.
import { readFile, stat } from "node:fs/promises";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createServer } from "./tools.mjs";

try {
  process.loadEnvFile(fileURLToPath(new URL("../.env.local", import.meta.url)));
} catch {
  /* no .env.local: the free job boards still work */
}

const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const server = createServer({ key: process.env.SERPER_API_KEY });

server.registerTool(
  "read_resume",
  {
    title: "Read resume",
    description: "Reads the text of the user's resume from a PDF, DOCX or TXT file on this computer.",
    inputSchema: { path: z.string().describe("Full path of the resume file, as given by the user") },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ path }) => {
    const type = extname(path).toLowerCase();
    if (![".pdf", ".docx", ".txt"].includes(type)) throw new Error("Use a PDF, DOCX or TXT file.");
    if ((await stat(path)).size > MAX_RESUME_BYTES) throw new Error("The file is larger than 5 MB.");
    const buf = await readFile(path);
    let text;
    if (type === ".pdf") text = (await (await import("unpdf")).extractText(new Uint8Array(buf), { mergePages: false })).text.join("\n");
    else if (type === ".docx") text = (await (await import("mammoth")).default.extractRawText({ buffer: buf })).value;
    else text = buf.toString("utf-8");
    if (text.trim().length < 50) throw new Error("No readable text was found. The file may be a scanned image.");
    return { content: [{ type: "text", text: text.trim().slice(0, 20_000) }] };
  },
);

await server.connect(new StdioServerTransport());
