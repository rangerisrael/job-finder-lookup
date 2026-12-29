"use client";

import { useSyncExternalStore } from "react";
import { cleanToken } from "./aiSettings";

/** The visitor's own Serper key: this tab only by default, or this browser if "remember" is on. */
const KEY = "job-finder.serper";
const listeners = new Set<() => void>();

export const readSearchKey = () => (typeof window === "undefined" ? "" : (localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY) ?? ""));

/** Pass "" to remove the key. */
export function saveSearchKey(key: string, remember: boolean) {
  localStorage.removeItem(KEY);
  sessionStorage.removeItem(KEY);
  const k = cleanToken(key);
  if (k) (remember ? localStorage : sessionStorage).setItem(KEY, k);
  listeners.forEach((l) => l());
}

export function useSearchKey(): string {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    readSearchKey,
    () => "",
  );
}

export const searchKeyHeader = (): Record<string, string> => {
  const k = readSearchKey();
  return k ? { "x-serper-key": k } : {};
};
