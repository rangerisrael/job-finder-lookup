// Link to MockMate, the mock interview app, with a job filled in. MockMate reads it in its lib/handoff.ts.
import { facets } from "./filters.mjs";

/** Another address (e.g. a local MockMate) can be set with NEXT_PUBLIC_MOCKMATE_URL. */
export const MOCKMATE_URL = process.env.NEXT_PUBLIC_MOCKMATE_URL || "https://mockinterview-agent-iota.vercel.app/";
const LEVEL = { intern: "junior", junior: "junior", mid: "mid", senior: "senior", lead: "senior" };

/**
 * The job goes after "#", which browsers don't send to servers. The resume is never included.
 * @param {string} [description] full text when it has been read, else the preview is used
 */
export function practiceUrl(job, description) {
  const level = LEVEL[facets(job).level[0]];
  const data = { role: job.title.slice(0, 100), company: job.company.slice(0, 100), ...(level ? { level } : {}), description: (description || job.snippet).slice(0, 6000) };
  return `${MOCKMATE_URL}#job=${encodeURIComponent(JSON.stringify(data))}`;
}
