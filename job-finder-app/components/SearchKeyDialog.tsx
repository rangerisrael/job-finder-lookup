"use client";

import { useEffect, useRef, useState } from "react";
import { CircleCheck } from "lucide-react";
import { isKeyRemembered, saveSearchKey, useSearchKey } from "@/lib/searchKey";
import { maskKey } from "@/lib/aiSettings";

/** Lets the visitor use their own Serper key instead of the server's. */
export function SearchKeyDialog({ onClose }: { onClose: () => void }) {
  const saved = useSearchKey();
  const ref = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState("");
  const [remember, setRemember] = useState(isKeyRemembered);
  // With a key saved, "Remember" can be changed without typing the key again.
  const canSave = !!key.trim() || (!!saved && remember !== isKeyRemembered());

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
      className="m-auto w-[min(100%-2rem,30rem)] rounded-card glass-sheet p-0 text-fg backdrop:bg-black/50 backdrop:backdrop-blur-sm"
    >
      <form
        className="space-y-5 p-5 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          saveSearchKey(key.trim() ? key : saved, remember);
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
        {saved && (
          <p className="flex items-center gap-2 rounded-control bg-success/10 p-3 text-sm text-success">
            <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
            <span>
              Your key is saved and in use: <span className="font-mono">{maskKey(saved)}</span>
            </span>
          </p>
        )}
        <div>
          <label htmlFor="serper-key" className="label">
            {saved ? "Use a different key" : "Serper API key"}
          </label>
          <input id="serper-key" type="password" autoComplete="off" spellCheck={false} className="field font-mono" value={key} onChange={(e) => setKey(e.target.value)} />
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
            {saved ? "Close" : "Cancel"}
          </button>
          <button className="btn-primary" disabled={!canSave}>
            Save
          </button>
        </div>
      </form>
    </dialog>
  );
}
