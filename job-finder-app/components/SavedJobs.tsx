"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { FilterBar, FilterPanel } from "@/components/JobFilters";
import { JobCard } from "@/components/JobCard";
import { Mascot } from "@/components/Mascot";
import { useCandidate } from "@/lib/candidate";
import { filterJobs, NO_FILTERS } from "@/lib/filters.mjs";
import { useSaved } from "@/lib/saved";
import type { JobFilters } from "@/lib/types";

const PER_PAGE = 10;
const DAY = 86_400_000;
const STATUSES = [
  ["all", "All"],
  ["saved", "To apply"],
  ["applied", "Applied"],
] as const;

const nothing = () => () => {};

/** The saved jobs page. They live in this browser, so there is nothing to show until it has loaded. */
export function SavedJobs() {
  const loaded = useSyncExternalStore(nothing, () => true, () => false);
  const count = useSaved().length;
  return (
    <div className="mx-auto w-full max-w-[90rem] flex-1 space-y-5 px-4 pt-4 pb-[max(4rem,env(safe-area-inset-bottom))] sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold sm:text-3xl">Saved jobs</h1>
        <Link href="/" className="btn-secondary max-sm:px-4!">
          <Search className="size-4" aria-hidden="true" />
          Find jobs
        </Link>
      </div>
      {loaded &&
        (count ? (
          <SavedList />
        ) : (
          <div className="card flex flex-col items-center gap-3 py-12! text-center">
            <Mascot pose="wave" className="size-24" />
            <h2 className="text-lg font-semibold">No saved jobs yet</h2>
            <p className="max-w-sm text-sm text-muted-foreground">Press Save on a job you like and it will be kept here, in this browser.</p>
          </div>
        ))}
    </div>
  );
}

function SavedList() {
  const saved = useSaved();
  const candidate = useCandidate();
  const [filters, setFilters] = useState<JobFilters>({ ...NO_FILTERS, sort: "saved" });
  const [status, setStatus] = useState<"all" | "saved" | "applied">("all");
  const [page, setPage] = useState(1);
  const [now] = useState(() => Date.now());
  const titleRef = useRef<HTMLHeadingElement>(null);

  const counts = { all: saved.length, saved: saved.filter((j) => j.status === "saved").length, applied: saved.filter((j) => j.status === "applied").length };
  const byId = new Map(saved.map((j) => [j.id, j]));
  // A job's age was worked out when it was found, so add the days it has been saved.
  const aged = saved
    .filter((j) => status === "all" || j.status === status)
    .map((j) => (j.ageDays === null || !j.savedAt ? j : { ...j, ageDays: j.ageDays + Math.max(0, Math.floor((now - j.savedAt) / DAY)) }));
  const { shown, groups } = filterJobs(aged, filters);
  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const current = Math.min(page, pages); // removing jobs can empty the last page
  const from = (current - 1) * PER_PAGE;

  const change = (f: JobFilters) => {
    setFilters(f);
    setPage(1);
  };
  const goTo = (p: number) => {
    setPage(p);
    requestAnimationFrame(() => {
      titleRef.current?.focus({ preventScroll: true });
      titleRef.current?.scrollIntoView();
    });
  };

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <FilterPanel filters={filters} onChange={change} groups={groups} hasApplied={false} />
      <section aria-labelledby="saved-title" className="@container space-y-4 min-[608px]:glass min-[608px]:rounded-card min-[608px]:p-6">
        <div role="group" aria-label="Show" className="grid grid-cols-3 gap-1 rounded-control border border-border bg-surface-2 p-1 sm:w-fit">
          {STATUSES.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={status === id}
              className={`min-h-11 cursor-pointer rounded-[calc(var(--radius)-5px)] px-3 text-sm font-semibold transition-colors sm:px-5 ${
                status === id ? "bg-surface text-brand shadow-sm" : "text-muted-foreground hover:text-fg"
              }`}
              onClick={() => {
                setStatus(id);
                setPage(1);
              }}
            >
              {label} <span className="font-normal tabular-nums">{counts[id]}</span>
            </button>
          ))}
        </div>
        <FilterBar filters={filters} onChange={change} groups={groups} hasApplied={false} shown={shown.length} placeholder="Search by title, company, skill or place" savedOrder />
        <h2 id="saved-title" ref={titleRef} tabIndex={-1} aria-live="polite" className="scroll-mt-20 text-sm text-muted-foreground outline-none">
          {shown.length > PER_PAGE ? `${from + 1} to ${Math.min(from + PER_PAGE, shown.length)} of ${shown.length} jobs` : `${shown.length} ${shown.length === 1 ? "job" : "jobs"}`}
        </h2>
        {shown.length ? (
          <ul className="divide-border @max-xl:space-y-4 @xl:divide-y">
            {shown.slice(from, from + PER_PAGE).map(({ id }) => {
              const job = byId.get(id)!;
              return <JobCard key={id} job={job} skills={candidate?.profile.skills ?? job.matchedSkills} candidate={candidate} status={job.status} brief />;
            })}
          </ul>
        ) : (
          <div className="flex flex-wrap items-center gap-4 py-6">
            <Mascot pose="oops" className="size-20" />
            <p className="text-sm">No saved jobs match.</p>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                change({ ...NO_FILTERS, sort: filters.sort });
                setStatus("all");
              }}
            >
              Show all saved jobs
            </button>
          </div>
        )}
        {pages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-between gap-3 border-t border-border pt-4">
            <button type="button" className="btn-secondary px-4!" disabled={current === 1} onClick={() => goTo(current - 1)}>
              <ChevronLeft className="size-4" aria-hidden="true" />
              Previous
            </button>
            <span className="text-sm text-muted-foreground tabular-nums">
              Page {current} of {pages}
            </span>
            <button type="button" className="btn-secondary px-4!" disabled={current === pages} onClick={() => goTo(current + 1)}>
              Next
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}
