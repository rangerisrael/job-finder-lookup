"use client";

import { useEffect, useSyncExternalStore } from "react";
import { cleanToken } from "./aiSettings";

/** The visitor's own Serper key: this tab only by default, or this browser if "remember" is on. */
const KEY = "job-finder.serper";
const listeners = new Set<() => void>();

export const readSearchKey = () => (typeof window === "undefined" ? "" : (localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY) ?? ""));

/** True when the saved key stays after the tab is closed. */
export const isKeyRemembered = () => typeof window !== "undefined" && localStorage.getItem(KEY) !== null;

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

/** Whether the server has its own Serper key; null until known. Asked once for each page load. */
let serverKey: boolean | null = null;
let asked = false;

export function useServerKey(): boolean | null {
  useEffect(() => {
    if (asked) return;
    asked = true;
    fetch("/api/jobs")
      .then((r) => r.json())
      .then((d: { serverKey: boolean }) => {
        serverKey = d.serverKey;
        listeners.forEach((l) => l());
      })
      .catch(() => {
        asked = false;
      });
  }, []);
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => serverKey,
    () => null,
  );
}

/** Event that opens the search key dialog in the header. */
export const OPEN_SEARCH_KEY = "open-search-key";
export const openSearchKey = () => window.dispatchEvent(new Event(OPEN_SEARCH_KEY));
