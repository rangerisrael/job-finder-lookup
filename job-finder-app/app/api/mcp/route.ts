import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createServer } from "@/mcp/tools.mjs";

/** Searches allowed each minute on this server instance, to be fair to the free job boards. */
const MAX_SEARCHES = 60;
let windowStart = 0;
let searches = 0;

function beforeSearch() {
  const now = Date.now();
  if (now - windowStart > 60_000) {
    windowStart = now;
    searches = 0;
  }
  if (++searches > MAX_SEARCHES) throw new Error("JobMate is busy. Try again in a minute.");
}

/**
 * JobMate for Claude, over the internet (MCP, Streamable HTTP). No login and no stored data: each request gets a new
 * server. It is public, so it must never be given the Serper key. See mcp/tools.mjs for the tools.
 */
export async function POST(req: Request) {
  const server = createServer({ online: true, beforeSearch });
  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true, maxRequestBodySize: 100_000 });
  await server.connect(transport);
  return transport.handleRequest(req);
}
