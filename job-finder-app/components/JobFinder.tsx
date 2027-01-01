"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FileUp, Loader2, Plug, Search } from "lucide-react";
import { FilterBar, FilterPanel } from "@/components/JobFilters";
import { FindWithClaude } from "@/components/FindWithClaude";
import { JobCard } from "@/components/JobCard";
import { Mascot, type MascotPose } from "@/components/Mascot";
import { NativeSelect } from "@/components/ui/native-select";
import { aiHeaders } from "@/lib/aiSettings";
import { setCandidate } from "@/lib/candidate";
import { activeCount, filterJobs, NO_FILTERS } from "@/lib/filters.mjs";
import { COUNTRIES } from "@/lib/jobs.mjs";
import { reportAI } from "@/lib/notify";
import { useSaved } from "@/lib/saved";
import { openSearchKey, searchKeyHeader, useSearchKey, useServerKey } from "@/lib/searchKey";
import type { JobFilters, Profile, SearchPrefs, SearchResult, SearchSource } from "@/lib/types";

const split = (s: string) =>
  s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

const SOURCES: Record<SearchSource, { name: string; note: string }> = {
  all: { name: "Google and free job boards", note: "The most jobs. Uses up to 9 Serper credits." },
  google: { name: "Google only", note: "LinkedIn, JobStreet, OnlineJobs.ph and company sites. Uses up to 9 Serper credits." },
  free: { name: "Free job boards only", note: "Himalayas, Jobicy and RemoteOK. Remote jobs only. No credits." },
};

export default function JobFinder() {
  const [prefs, setPrefs] = useState<SearchPrefs>({ country: "ph", city: "", remote: false, days: 30, source: "all" });
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [resume, setResume] = useState("");
  // Comma-separated while editing, so typing a comma works.
  const [titles, setTitles] = useState("");
  const [skills, setSkills] = useState("");
  const [result, setResult] = useState<SearchResult | null>(null);
  const [filters, setFilters] = useState<JobFilters>(NO_FILTERS);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<"" | "reading" | "searching">("");
  const [error, setError] = useState("");
  const serverKey = useServerKey();
  const ownKey = useSearchKey();
  const saved = useSaved();
  const resultsRef = useRef<HTMLHeadingElement>(null);
  const needsKey = serverKey === false && !ownKey && prefs.source !== "free";

  // Easy Apply on the saved jobs page uses the same resume.
  useEffect(() => setCandidate(profile && resume ? { profile, resume } : null), [profile, resume]);

  async function search(titleList: string[], skillList: string[], years: number | null) {
    setBusy("searching");
    setError("");
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...searchKeyHeader(), ...aiHeaders() },
        body: JSON.stringify({ ...prefs, titles: titleList.slice(0, 3), skills: skillList.slice(0, 40), yearsExperience: years }),
      });
      const d = await res.json();
      if (!res.ok) {
        if (d.kind === "no_key" || d.kind === "invalid_key") openSearchKey();
        throw new Error(d.error);
      }
      reportAI(d.aiError);
      setResult(d);
      setFilters(NO_FILTERS); // old choices may not exist in the new results
      setEditing(false);
      requestAnimationFrame(() => resultsRef.current?.focus());
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Search failed. Try again.");
    } finally {
      setBusy("");
    }
  }

  /** Reads the resume, then searches straight away with what it found. */
  async function scan() {
    setBusy("reading");
    setError("");
    setResult(null);
    try {
      const form = new FormData();
      if (file) form.set("file", file);
      else form.set("text", text);
      const res = await fetch("/api/resume", { method: "POST", headers: aiHeaders(), body: form });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      reportAI(d.aiError);
      const p = d.profile as Profile;
      setProfile(p);
      setResume(d.resume);
      setTitles(p.titles.join(", "));
      setSkills(p.skills.join(", "));
      if (!p.titles.length) throw new Error("No job title was found in your resume. Type the job you want below, then press Search.");
      await search(p.titles, p.skills, p.yearsExperience);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Could not read your resume.");
      setBusy("");
    }
  }

  const statusOf = (id: string) => saved.find((s) => s.id === id)?.status;
  const jobs = result?.jobs.filter((j) => j.kind !== "listing") ?? [];
  const listings = result?.jobs.filter((j) => j.kind === "listing") ?? [];
  const skillList = split(skills);
  const candidate = profile && resume ? { profile, resume } : null;
  const applied = new Set(saved.filter((s) => s.status === "applied").map((s) => s.id));
  const { shown, groups } = filterJobs(jobs, filters, applied);
  const where = prefs.remote ? "Remote" : [prefs.city, COUNTRIES[prefs.country as keyof typeof COUNTRIES].name].filter(Boolean).join(", ");
  const claudeSearch = {
    titles: split(titles),
    country: COUNTRIES[prefs.country as keyof typeof COUNTRIES].name,
    city: prefs.remote ? "" : prefs.city,
    remote: prefs.remote,
    days: prefs.days,
    resume: (profile && resume) || (file || text.trim().length < 50 ? "" : text.trim().slice(0, 15_000)),
  };
  const pose: MascotPose = busy ? "search" : error || (result && !jobs.length) ? "oops" : result ? "cheer" : "wave";
  const speech =
    busy === "reading"
      ? "Reading your resume…"
      : busy
        ? "Looking for jobs that fit you…"
        : error
          ? "Something needs fixing. See below."
          : result
            ? jobs.length
              ? `I found ${jobs.length} ${jobs.length === 1 ? "job" : "jobs"} for you!`
              : "Nothing yet. Try another title."
            : "Hi, I'm Jobby! Let's find you a job.";

  const place = (
    <div className={`grid gap-4 ${result ? "" : "sm:grid-cols-3"}`}>
      <div className="col-span-full">
        <label htmlFor="source" className="label">
          Search in
        </label>
        <NativeSelect id="source" value={prefs.source} onChange={(e) => setPrefs({ ...prefs, source: e.target.value as SearchSource })}>
          {Object.entries(SOURCES).map(([id, s]) => (
            <option key={id} value={id}>
              {s.name}
            </option>
          ))}
        </NativeSelect>
        <span className="hint">{SOURCES[prefs.source].note}</span>
      </div>
      <div>
        <label htmlFor="country" className="label">
          Country
        </label>
        <NativeSelect id="country" value={prefs.country} onChange={(e) => setPrefs({ ...prefs, country: e.target.value })}>
          {Object.entries(COUNTRIES).map(([id, c]) => (
            <option key={id} value={id}>
              {c.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div>
        <label htmlFor="city" className="label">
          City <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <input id="city" className="field" value={prefs.city} maxLength={60} disabled={prefs.remote} onChange={(e) => setPrefs({ ...prefs, city: e.target.value })} />
      </div>
      <div>
        <label htmlFor="days" className="label">
          Posted
        </label>
        <NativeSelect id="days" value={prefs.days} onChange={(e) => setPrefs({ ...prefs, days: Number(e.target.value) })}>
          <option value={1}>Past day</option>
          <option value={7}>Past week</option>
          <option value={30}>Past month</option>
        </NativeSelect>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm sm:col-span-full">
        <input type="checkbox" className="size-4 accent-[var(--brand)]" checked={prefs.remote} onChange={(e) => setPrefs({ ...prefs, remote: e.target.checked })} />
        Remote jobs only
      </label>
    </div>
  );

  const restart = (
    <button
      type="button"
      className="btn-secondary"
      disabled={!!busy}
      onClick={() => {
        setProfile(null);
        setResult(null);
        setError("");
      }}
    >
      Use another resume
    </button>
  );

  const searchForm = profile && (
    <form
      className={result ? "space-y-4" : "card space-y-5"}
      onSubmit={(e) => {
        e.preventDefault();
        void search(split(titles), skillList, profile.yearsExperience);
      }}
    >
      {!result && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">From your resume</h2>
          {restart}
        </div>
      )}
      <div>
        <label htmlFor="titles" className="label">
          Job titles
        </label>
        <input id="titles" className="field" value={titles} onChange={(e) => setTitles(e.target.value)} />
        <span className="hint">Up to 3, separated by commas.</span>
      </div>
      <div>
        <label htmlFor="skills" className="label">
          Skills
        </label>
        <textarea id="skills" rows={result ? 5 : 2} className="field" value={skills} onChange={(e) => setSkills(e.target.value)} />
      </div>
      <div>
        <label htmlFor="years" className="label">
          Years of experience
        </label>
        <input
          id="years"
          type="number"
          min={0}
          max={60}
          className="field max-w-32"
          value={profile.yearsExperience ?? ""}
          onChange={(e) => setProfile({ ...profile, yearsExperience: e.target.value === "" ? null : Number(e.target.value) })}
        />
      </div>
      {place}
      <button className="btn-primary w-full" disabled={!!busy || !split(titles).length}>
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Search className="size-4" aria-hidden="true" />}
        {busy ? "Searching for jobs…" : result ? "Search again" : "Search"}
      </button>
    </form>
  );

  return (
    <>
      <div className={`mx-auto w-full ${result ? "max-w-[90rem]" : "max-w-4xl"} flex-1 space-y-4 px-4 pt-4 pb-[max(4rem,env(safe-area-inset-bottom))] sm:space-y-6 sm:px-6`}>
        {result ? (
          <h1 className="sr-only">Jobs that fit your resume</h1>
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h1 className="text-3xl font-semibold sm:max-w-md sm:text-4xl">Upload your resume. See jobs that fit.</h1>
            <div className="flex items-center gap-3">
              <Mascot pose={pose} className="size-24 sm:order-last sm:size-32" />
              <p role="status" className="glass rounded-2xl rounded-bl-sm px-4 py-3 text-sm font-medium sm:max-w-52 sm:rounded-br-sm sm:rounded-bl-2xl">
                {speech}
              </p>
            </div>
          </div>
        )}

        {needsKey && (
          <div className="card flex items-center justify-between gap-4 max-sm:p-4!">
            <p className="text-sm">Add a Serper key to include jobs from Google. Without it, you only get remote jobs from the free boards.</p>
            <button type="button" className="btn-secondary shrink-0 max-sm:px-4!" onClick={() => openSearchKey()}>
              Add key
            </button>
          </div>
        )}

        {result ? null : !profile ? (
          <form
            className="card space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              void scan();
            }}
          >
            <label className="flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-control border-2 border-dashed border-input p-6 text-center hover:border-brand has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--ring)]">
              <FileUp className="size-7 text-brand" aria-hidden="true" />
              <span className="font-medium break-all">{file ? file.name : "Choose your resume"}</span>
              <span className="text-xs text-muted-foreground">PDF, DOCX or TXT, up to 5 MB</span>
              <input type="file" accept=".pdf,.docx,.txt" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
            {!file && (
              <div>
                <label htmlFor="resume-text" className="label">
                  Or paste it
                </label>
                <textarea id="resume-text" rows={4} className="field" value={text} onChange={(e) => setText(e.target.value)} />
              </div>
            )}
            {place}
            <button className="btn-primary w-full" disabled={!!busy || (!file && text.trim().length < 50)}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Search className="size-4" aria-hidden="true" />}
              {busy === "reading" ? "Reading your resume…" : busy ? "Searching for jobs…" : "Find my jobs"}
            </button>
            <p className="text-xs text-muted-foreground">
              Your resume is not stored. Only the job titles and location are sent to Google search and the job boards. If you add an AI key, the resume text goes to that AI
              provider, for the search and for Easy Apply emails.
            </p>
          </form>
        ) : (
          searchForm
        )}

        {error && (
          <p role="alert" className="rounded-control bg-danger/10 p-4 text-sm text-danger">
            {error}
          </p>
        )}

        {!result && (
          <section aria-labelledby="claude-title" className="card flex flex-col gap-4 max-sm:p-4! sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="claude-title" className="font-semibold">
                Do you use Claude?
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">Find jobs and write emails in your own Claude chat, with no search key or AI key. Connect JobMate to Claude once, then press Find jobs.</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <FindWithClaude search={claudeSearch} />
              <Link href="/connect" className="btn-secondary max-sm:px-4!">
                <Plug className="size-4" aria-hidden="true" />
                Connect
              </Link>
            </div>
          </section>
        )}

        {/* Filters | jobs | your search. Below xl the right column's cards move above and below the jobs. */}
        {result && (
          <div className="grid grid-cols-1 items-start gap-4 sm:gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_19rem]">
            {jobs.length > 0 ? (
              <FilterPanel filters={filters} onChange={setFilters} groups={groups} hasApplied={applied.size > 0} />
            ) : (
              <div className="hidden lg:block" />
            )}

            <section aria-labelledby="results-title" className="@container space-y-4 min-[608px]:glass min-[608px]:rounded-card min-[608px]:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="results-title" ref={resultsRef} tabIndex={-1} className="scroll-mt-20 text-xl font-semibold outline-none">
                  {activeCount(filters) ? `${shown.length} of ${jobs.length} jobs` : `${jobs.length} ${jobs.length === 1 ? "job" : "jobs"} found`}
                </h2>
                <FindWithClaude search={claudeSearch} label="Find more with Claude" />
              </div>
              {jobs.length > 0 && <FilterBar filters={filters} onChange={setFilters} groups={groups} hasApplied={applied.size > 0} shown={shown.length} />}
              {!shown.length && (
                <div className="flex flex-wrap items-center gap-4 py-6">
                  <Mascot pose="oops" className="size-20" />
                  <p className="text-sm">
                    {jobs.length ? "No jobs match these filters." : "No single job posts matched. Try a broader title, a longer date range, or remove the city."}
                  </p>
                  {jobs.length > 0 && (
                    <button type="button" className="btn-secondary" onClick={() => setFilters({ ...NO_FILTERS, sort: filters.sort })}>
                      Clear filters
                    </button>
                  )}
                </div>
              )}
              <ul className="divide-border @max-xl:space-y-4 @xl:divide-y">
                {shown.map((j) => (
                  <JobCard key={j.id} job={j} skills={skillList} candidate={candidate} status={statusOf(j.id)} />
                ))}
              </ul>
            </section>

            <div className="contents xl:sticky xl:top-4 xl:block xl:max-h-[calc(100dvh-2rem)] xl:space-y-5 xl:overflow-y-auto xl:rounded-card">
              <section aria-labelledby="search-title" className="card space-y-4 max-xl:order-first max-sm:p-4! lg:max-xl:col-span-2 xl:p-5!">
                <div className="flex items-center gap-3">
                  <Mascot pose={pose} className="size-12 shrink-0 xl:size-16" />
                  <div className="min-w-0 flex-1">
                    <p role="status" className="text-sm font-medium">
                      {speech}
                    </p>
                    <p className="truncate text-xs text-muted-foreground xl:hidden">{[titles, where].filter(Boolean).join(" · ")}</p>
                  </div>
                  <button type="button" className="btn-secondary shrink-0 px-4! xl:hidden!" onClick={() => setEditing(!editing)} aria-expanded={editing}>
                    {editing ? "Close" : "Edit"}
                    <span className="sr-only"> your search</span>
                  </button>
                </div>
                <div className="hidden items-center justify-between gap-3 xl:flex">
                  <h2 id="search-title" className="font-semibold">
                    Your search
                  </h2>
                  <button type="button" className="min-h-11 text-sm font-medium text-brand hover:underline" onClick={() => setEditing(!editing)} aria-expanded={editing}>
                    {editing ? "Close" : "Edit"}
                  </button>
                </div>
                {editing ? (
                  <>
                    {searchForm}
                    <div className="xl:hidden">{restart}</div>
                  </>
                ) : (
                  // Below xl the line under the mascot sums this up, so the jobs start higher.
                  <div className="hidden space-y-4 xl:block">
                    <dl className="space-y-2 text-sm">
                      {[
                        ["Job titles", titles],
                        ["Search in", SOURCES[prefs.source].name],
                        ["Location", where],
                        ["Experience", profile?.yearsExperience == null ? "Not set" : `${profile.yearsExperience} years`],
                        ["Skills", `${skillList.length} from your resume`],
                      ].map(([k, v]) => (
                        <div key={k}>
                          <dt className="text-xs text-muted-foreground">{k}</dt>
                          <dd className="break-words">{v}</dd>
                        </div>
                      ))}
                    </dl>
                    {restart}
                  </div>
                )}
                <p className={`text-xs text-muted-foreground ${editing ? "" : "max-xl:hidden"}`}>
                  {result.rankedBy === "ai" ? "Ranked by AI" : "Ranked by keywords"}. Google results are scored from a short preview, so check the full post before you apply.{" "}
                  {result.creditsUsed} Serper credits used.
                </p>
                {result.warnings.map((w) => (
                  <p key={w} className="text-xs text-warning">
                    {w}
                  </p>
                ))}
              </section>

              {listings.length > 0 && (
                <section aria-labelledby="boards-title" className="card max-xl:order-last lg:max-xl:col-span-2 xl:p-5!">
                  <h2 id="boards-title" className="font-semibold">
                    More on job boards
                  </h2>
                  <ul className="mt-2">
                    {listings.map((j) => (
                      <li key={j.id}>
                        <a href={j.url} target="_blank" rel="noopener noreferrer" className="block py-2 text-sm hover:text-brand hover:underline">
                          {j.title}
                          <span className="block text-xs text-muted-foreground">{j.source}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
