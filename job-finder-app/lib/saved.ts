"use client";

import { useSyncExternalStore } from "react";
import type { Job } from "./types";

/** Saved jobs, kept only in this browser. */
export type SavedJob = Job & { status: "saved" | "applied" };

const KEY = "job-finder.saved";
const EMPTY: SavedJob[] = [];
const listeners = new Set<() => void>();
let raw: string | null | undefined;
let value: SavedJob[] = EMPTY;

function read(): SavedJob[] {
  const r = localStorage.getItem(KEY);
  if (r !== raw) {
    raw = r;
    try {
      value = r ? (JSON.parse(r) as SavedJob[]) : EMPTY;
    } catch {
      value = EMPTY;
    }
  }
  return value;
}

/** Sets a job's status; null removes it. */
export function setSaved(job: Job, status: SavedJob["status"] | null) {
  const rest = read().filter((j) => j.id !== job.id);
  localStorage.setItem(KEY, JSON.stringify(status ? [{ ...job, status }, ...rest] : rest));
  listeners.forEach((l) => l());
}

export function useSaved(): SavedJob[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      window.addEventListener("storage", cb);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", cb);
      };
    },
    read,
    () => EMPTY,
  );
}
