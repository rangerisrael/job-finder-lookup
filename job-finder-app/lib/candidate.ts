"use client";

import { useSyncExternalStore } from "react";
import type { Candidate } from "./types";

/** The resume read on the home page, shared with the other pages. In memory only: gone after a reload. */
let value: Candidate | null = null;
const listeners = new Set<() => void>();

export function setCandidate(c: Candidate | null) {
  value = c;
  listeners.forEach((l) => l());
}

export function useCandidate(): Candidate | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => value,
    () => null,
  );
}
