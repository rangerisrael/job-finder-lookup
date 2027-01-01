"use client";

import { useSyncExternalStore } from "react";
import type { Job } from "./types";

/** Saved jobs, kept only in this browser. */
export type SavedJob = Job & {
  status: "saved" | "applied";
  /** When it was saved (ms). Missing on jobs saved before this was recorded. */
  savedAt?: number;
};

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

function write(list: SavedJob[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
  listeners.forEach((l) => l());
}

/** Saves a job (newest first) or changes its status in place; null removes it. Returns a function that puts a removed job back. */
export function setSaved(job: Job, status: SavedJob["status"] | null): () => void {
  const list = read();
  const at = list.findIndex((j) => j.id === job.id);
  const old = list[at];
  if (!status) write(list.filter((j) => j.id !== job.id));
  else if (old) write(list.map((j) => (j === old ? { ...old, status } : j)));
  else write([{ ...job, status, savedAt: Date.now() }, ...list]);
  return () => {
    if (old && !read().some((j) => j.id === old.id)) write(read().toSpliced(at, 0, old));
  };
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
