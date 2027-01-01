"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, BriefcaseBusiness, CircleCheck, KeyRound, Mic, Plug } from "lucide-react";
import { AISettingsButton } from "@/components/AISettings";
import { SearchKeyDialog } from "@/components/SearchKeyDialog";
import { ThemeToggle } from "@/components/ThemeToggle";
import { MOCKMATE_URL } from "@/lib/mockmate.mjs";
import { useSaved } from "@/lib/saved";
import { OPEN_SEARCH_KEY, useSearchKey, useServerKey } from "@/lib/searchKey";

/** The top bar on every page. It stays in view below lg, where there is no sidebar. */
export function AppHeader() {
  const count = useSaved().length;
  const ownKey = useSearchKey();
  const serverKey = useServerKey();
  const hasKey = !!ownKey || serverKey === true;
  const [keyDialog, setKeyDialog] = useState(false);
  const path = usePathname();
  const here = (href: string) => (path === href ? "border-brand! text-brand!" : "");

  useEffect(() => {
    const show = () => setKeyDialog(true);
    window.addEventListener(OPEN_SEARCH_KEY, show);
    return () => window.removeEventListener(OPEN_SEARCH_KEY, show);
  }, []);

  return (
    <header className="mx-auto flex w-full items-center justify-between gap-3 border-border px-4 py-2.5 max-lg:sticky max-lg:top-0 max-lg:z-30 max-lg:border-b max-lg:bg-glass-strong max-lg:backdrop-blur-xl sm:px-6 lg:max-w-[90rem] lg:py-4">
      <Link href="/" className="flex min-h-11 items-center gap-2 rounded-control font-display text-lg font-semibold" aria-label="JobMate: find jobs">
        <BriefcaseBusiness className="size-6 text-brand" aria-hidden="true" />
        <span className="max-[419px]:hidden">JobMate</span>
      </Link>
      <div className="flex gap-1.5 sm:gap-2">
        <Link href="/saved" className={`btn-secondary px-3! ${here("/saved")}`} aria-current={path === "/saved" ? "page" : undefined}>
          <Bookmark className="size-4" aria-hidden="true" />
          <span className="max-sm:sr-only">Saved</span>
          {count > 0 && <span className="rounded-full bg-brand-soft px-1.5 text-xs text-brand tabular-nums">{count}</span>}
        </Link>
        {/* On phones the home page links to this, and each job has its own Practice button. */}
        <Link href="/connect" className={`btn-secondary min-w-11 px-3! max-sm:hidden ${here("/connect")}`} aria-current={path === "/connect" ? "page" : undefined} title="Connect to Claude">
          <Plug className="size-4" aria-hidden="true" />
          <span className="sr-only xl:not-sr-only">Connect to Claude</span>
        </Link>
        <a href={MOCKMATE_URL} target="_blank" rel="noopener" className="btn-secondary min-w-11 px-3! max-sm:hidden" title="Practice interviews in MockMate">
          <Mic className="size-4" aria-hidden="true" />
          <span className="sr-only lg:not-sr-only">MockMate</span>
        </a>
        <button type="button" className="btn-secondary min-w-11 px-3!" onClick={() => setKeyDialog(true)} title="Job search key">
          {hasKey ? <CircleCheck className="size-4 text-success" aria-hidden="true" /> : <KeyRound className="size-4" aria-hidden="true" />}
          <span className="sr-only lg:not-sr-only">{hasKey ? "Search key added" : "Add search key"}</span>
        </button>
        <AISettingsButton />
        <ThemeToggle />
      </div>
      {keyDialog && <SearchKeyDialog onClose={() => setKeyDialog(false)} />}
    </header>
  );
}
