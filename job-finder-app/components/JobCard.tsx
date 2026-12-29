"use client";

import { useId, useState } from "react";
import { Bookmark, BookmarkCheck, ChevronDown, ExternalLink, Loader2, Mic } from "lucide-react";
import { CompanyIcon } from "@/components/CompanyIcon";
import { canReadDetails } from "@/lib/jobDetails.mjs";
import { practiceUrl } from "@/lib/mockmate.mjs";
import { setSaved, type SavedJob } from "@/lib/saved";
import { searchKeyHeader } from "@/lib/searchKey";
import type { Job } from "@/lib/types";

type Details = { text: string; via: string; creditsUsed: number; matchedSkills: string[] };

/** Descriptions read since the page loaded, so filtering or reopening a job never pays for one twice. */
const cache = new Map<string, Details>();

export function JobCard({ job, skills, status }: { job: Job; skills: string[]; status?: SavedJob["status"] }) {
  const [details, setDetails] = useState<Details | null>(() =>
    job.description ? { text: job.description, via: "job board", creditsUsed: 0, matchedSkills: job.matchedSkills } : (cache.get(job.url) ?? null),
  );
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const tone = job.score >= 70 ? "text-success" : job.score >= 45 ? "text-warning" : "text-muted-foreground";
  const matched = details?.matchedSkills ?? job.matchedSkills;

  const readable = !!job.description || canReadDetails(job.url);
  const panelId = useId();

  /** Opens or closes the job. The first time, reads its full description where the site allows it. */
  async function toggle() {
    setOpen(!open);
    if (open || details || loading || !readable) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/job-details", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...searchKeyHeader() },
        body: JSON.stringify({ url: job.url, skills: skills.slice(0, 40) }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      cache.set(job.url, d);
      setDetails(d);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Could not read the job.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <li className="py-5 last:pb-0">
      {/* The title button covers this whole block, so a click anywhere on it opens the job. */}
      <div className="group relative -m-3 rounded-control p-3 hover:bg-surface-2">
        <div className="flex items-start gap-4">
          <CompanyIcon name={job.company} />
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-semibold break-words">
              <button
                type="button"
                className="cursor-pointer text-left group-hover:text-brand after:absolute after:inset-0 after:rounded-control"
                onClick={toggle}
                aria-expanded={open}
                aria-controls={panelId}
              >
                {job.title}
              </button>
            </h3>
            <p className="mt-0.5 text-sm text-muted-foreground">{[job.company, job.place, job.salary, job.source, job.date].filter(Boolean).join(" · ")}</p>
          </div>
          <p className="shrink-0 text-right">
            <span className={`font-mono text-xl font-bold ${tone}`}>{job.score}</span>
            <span className="block text-xs text-muted-foreground">match</span>
          </p>
          <ChevronDown className={`mt-1 size-5 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        </div>
        {job.reason && <p className="mt-3 text-sm">{job.reason}</p>}
        {!(open && details) && job.snippet && <p className="mt-3 text-sm text-muted-foreground">{job.snippet}</p>}
        {(matched.length > 0 || job.isRemote) && (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Your skills found in this job">
            {job.isRemote && <li className="badge">Remote</li>}
            {matched.map((s) => (
              <li key={s} className="badge border-transparent! bg-brand-soft! text-brand!">
                {s}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div id={panelId} hidden={!open}>
        {loading && (
          <p role="status" className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Reading the full description…
          </p>
        )}
        {!readable && (
          <p className="mt-6 rounded-control bg-surface-2 p-4 text-sm">
            {job.source} doesn&apos;t allow apps to read its posts, so this is only Google&apos;s preview. Press View and apply to read the full description there.
          </p>
        )}
        {details && (
          <div
            className="mt-6 max-h-[32rem] overflow-y-auto rounded-control bg-surface-2 p-4 text-sm whitespace-pre-line"
            tabIndex={0}
            role="region"
            aria-label={`Description of ${job.title}`}
          >
            {details.text}
            {details.creditsUsed > 0 && <span className="mt-3 block text-xs text-muted-foreground">Reading this page used {details.creditsUsed} Serper credits.</span>}
          </div>
        )}
        {error && (
          <p role="alert" className="mt-6 text-sm text-danger">
            {error}
          </p>
        )}
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        <a href={job.url} target="_blank" rel="noopener" className="btn-primary">
          <ExternalLink className="size-4" aria-hidden="true" />
          View and apply
        </a>
        <a href={practiceUrl(job, details?.text)} target="_blank" rel="noopener" className="btn-secondary" title="Practice for this job in MockMate">
          <Mic className="size-4" aria-hidden="true" />
          Practice interview
        </a>
        <button type="button" className="btn-secondary" onClick={() => setSaved(job, status ? null : "saved")} aria-pressed={!!status}>
          {status ? <BookmarkCheck className="size-4 text-brand" aria-hidden="true" /> : <Bookmark className="size-4" aria-hidden="true" />}
          {status ? "Saved" : "Save"}
        </button>
        {status && (
          <label className="flex min-h-11 cursor-pointer items-center gap-2 px-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[var(--brand)]"
              checked={status === "applied"}
              onChange={(e) => setSaved(job, e.target.checked ? "applied" : "saved")}
            />
            Applied
          </label>
        )}
      </div>
    </li>
  );
}
