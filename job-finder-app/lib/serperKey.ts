/** The visitor's own Serper key if they added one, else the server's SERPER_API_KEY. Never logged or stored. */
export function serperKey(req: Request): string {
  const own = req.headers.get("x-serper-key")?.trim() ?? "";
  return own && own.length <= 200 ? own : (process.env.SERPER_API_KEY ?? "");
}
