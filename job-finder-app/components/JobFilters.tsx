"use client";

import { useState } from "react";
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { NativeSelect } from "@/components/ui/native-select";
import { activeCount, NO_FILTERS, optionLabel } from "@/lib/filters.mjs";
import type { JobFilters as Filters } from "@/lib/types";

type Group = { id: string; label: string; options: { value: string; label: string; count: number }[] };
type Props = { filters: Filters; onChange: (f: Filters) => void; groups: Group[]; hasApplied: boolean };

const SHOWN = 6;
const AGES: [number, string][] = [[0, "Any time"], [1, "Past day"], [3, "Past 3 days"], [7, "Past week"], [14, "Past 2 weeks"]];
const SCORES: [number, string][] = [[0, "Any match"], [45, "45 or higher"], [60, "60 or higher"], [70, "70 or higher"]];

const toggle = (f: Filters, group: string, value: string): Filters => {
  const now = f.picked[group] ?? [];
  return { ...f, picked: { ...f.picked, [group]: now.includes(value) ? now.filter((v) => v !== value) : [...now, value] } };
};

function Check({ label, count, checked, onChange }: { label: string; count?: number; checked: boolean; onChange: () => void }) {
  const empty = count === 0 && !checked;
  return (
    <label className={`flex min-h-11 items-center gap-2.5 text-sm lg:min-h-8 ${empty ? "text-muted-foreground" : "cursor-pointer"}`}>
      <input type="checkbox" className="size-4 shrink-0 accent-[var(--brand)]" checked={checked} disabled={empty} onChange={onChange} />
      <span className="min-w-0 flex-1 break-words">{label}</span>
      {count !== undefined && <span className="text-xs text-muted-foreground tabular-nums">{count}</span>}
    </label>
  );
}

function FilterGroup({ group, filters, onChange }: { group: Group; filters: Filters; onChange: Props["onChange"] }) {
  const [all, setAll] = useState(false);
  const picked = filters.picked[group.id] ?? [];
  // Chosen options stay visible even when the list is short.
  const list = all ? group.options : group.options.filter((o, i) => i < SHOWN || picked.includes(o.value));
  return (
    <details open className="group border-t border-border pt-3">
      <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">
        {group.label}
        <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div role="group" aria-label={group.label} className="pt-1">
        {list.map((o) => (
          <Check key={o.value} label={o.label} count={o.count} checked={picked.includes(o.value)} onChange={() => onChange(toggle(filters, group.id, o.value))} />
        ))}
        {group.options.length > SHOWN && (
          <button type="button" className="min-h-11 text-sm font-medium text-brand hover:underline lg:min-h-8" onClick={() => setAll(!all)} aria-expanded={all}>
            {all ? "Show fewer" : `Show all ${group.options.length}`}
          </button>
        )}
      </div>
    </details>
  );
}

/** The filter panel: a sidebar on wide screens, folded behind a button on small ones. */
export function FilterPanel({ filters, onChange, groups, hasApplied }: Props) {
  const [open, setOpen] = useState(false);
  const n = activeCount(filters);
  return (
    <aside aria-label="Filter jobs" className="lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto lg:rounded-card">
      <button type="button" className="btn-secondary w-full lg:hidden!" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="filter-panel">
        <SlidersHorizontal className="size-4" aria-hidden="true" />
        {open ? "Hide filters" : n ? `Filters (${n})` : "Filters"}
      </button>
      <div id="filter-panel" className={`card space-y-4 max-lg:mt-3 lg:block lg:p-5! ${open ? "" : "hidden"}`}>
        <div className="flex min-h-8 items-center justify-between">
          <h3 className="font-semibold">Filters</h3>
          {n > 0 && (
            <button type="button" className="text-sm font-medium text-brand hover:underline" onClick={() => onChange({ ...NO_FILTERS, sort: filters.sort })}>
              Clear all
            </button>
          )}
        </div>
        <div>
          <label htmlFor="f-age" className="label">
            Date posted
          </label>
          <NativeSelect id="f-age" value={filters.maxAge} onChange={(e) => onChange({ ...filters, maxAge: Number(e.target.value) })}>
            {AGES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <label htmlFor="f-score" className="label">
            Match score
          </label>
          <NativeSelect id="f-score" value={filters.minScore} onChange={(e) => onChange({ ...filters, minScore: Number(e.target.value) })}>
            {SCORES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <Check label="Salary shown" checked={filters.salary} onChange={() => onChange({ ...filters, salary: !filters.salary })} />
          {(hasApplied || filters.hideApplied) && <Check label="Hide jobs I applied to" checked={filters.hideApplied} onChange={() => onChange({ ...filters, hideApplied: !filters.hideApplied })} />}
        </div>
        {groups.map((g) => (
          <FilterGroup key={g.id} group={g} filters={filters} onChange={onChange} />
        ))}
      </div>
    </aside>
  );
}

/** Text search and sort order, plus a removable chip for each filter that is on. */
export function FilterBar({ filters, onChange }: Pick<Props, "filters" | "onChange">) {
  const chips: { key: string; label: string; next: Filters }[] = [
    ...(filters.maxAge ? [{ key: "age", label: AGES.find(([v]) => v === filters.maxAge)?.[1] ?? "", next: { ...filters, maxAge: 0 } }] : []),
    ...(filters.minScore ? [{ key: "score", label: `Match ${filters.minScore}+`, next: { ...filters, minScore: 0 } }] : []),
    ...(filters.salary ? [{ key: "salary", label: "Salary shown", next: { ...filters, salary: false } }] : []),
    ...(filters.hideApplied ? [{ key: "applied", label: "Not applied", next: { ...filters, hideApplied: false } }] : []),
    ...Object.entries(filters.picked).flatMap(([g, vs]) => vs.map((v) => ({ key: `${g}:${v}`, label: v === "unknown" ? `${optionLabel(g, v)} (${g})` : optionLabel(g, v), next: toggle(filters, g, v) }))),
  ];
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search in these jobs"
            placeholder="Search in these jobs, e.g. react -senior"
            className="field pl-10!"
            value={filters.text}
            onChange={(e) => onChange({ ...filters, text: e.target.value })}
          />
        </div>
        <NativeSelect aria-label="Sort by" wrapperClassName="sm:w-48" value={filters.sort} onChange={(e) => onChange({ ...filters, sort: e.target.value as Filters["sort"] })}>
          <option value="match">Best match first</option>
          <option value="newest">Newest first</option>
          <option value="company">Company A to Z</option>
        </NativeSelect>
      </div>
      {chips.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Filters that are on">
          {chips.map((c) => (
            <li key={c.key}>
              <button
                type="button"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-brand-soft px-3 text-sm font-medium text-brand hover:underline"
                onClick={() => onChange(c.next)}
                aria-label={`Remove filter: ${c.label}`}
              >
                {c.label}
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
