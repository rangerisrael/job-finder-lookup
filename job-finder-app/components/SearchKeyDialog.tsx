"use client";

import { useEffect, useRef, useState } from "react";
import { saveSearchKey, useSearchKey } from "@/lib/searchKey";
import { maskKey } from "@/lib/aiSettings";

/** Lets the visitor use their own Serper key instead of the server's. */
export function SearchKeyDialog({ onClose }: { onClose: () => void }) {
  const saved = useSearchKey();
  const ref = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState("");
  const [remember, setRemember] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="search-key-title"
      className="m-auto w-[min(100%-2rem,30rem)] rounded-card border border-border bg-surface p-0 text-fg shadow-card backdrop:bg-black/50 backdrop:backdrop-blur-sm"
    >
      <form
        className="space-y-5 p-5 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          saveSearchKey(key, remember);
          onClose();
        }}
      >
        <div>
          <h2 id="search-key-title" className="text-lg font-semibold">
            Job search key
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Job openings are found on Google through Serper.{" "}
            <a href="https://serper.dev/api-key" target="_blank" rel="noreferrer" className="font-medium text-brand underline underline-offset-2">
              Get a Serper key ↗
            </a>
          </p>
        </div>
        <div>
          <label htmlFor="serper-key" className="label">
            Serper API key
          </label>
          <input id="serper-key" type="password" autoComplete="off" spellCheck={false} className="field font-mono" value={key} onChange={(e) => setKey(e.target.value)} />
          {saved && <span className="hint">Saved now: {maskKey(saved)}</span>}
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" className="size-4 accent-[var(--brand)]" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Remember on this device
        </label>
        <div className="flex flex-wrap justify-end gap-2">
          {saved && (
            <button
              type="button"
              className="btn-secondary mr-auto text-danger!"
              onClick={() => {
                saveSearchKey("", false);
                onClose();
              }}
            >
              Remove
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" disabled={!key.trim()}>
            Save
          </button>
        </div>
      </form>
    </dialog>
  );
}
