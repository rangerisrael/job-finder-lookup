"use client";

import { useState } from "react";
import Image from "next/image";
import { Building2 } from "lucide-react";

/** Company icon, or its initials when none is found. Decorative: the name is in the text beside it. */
export function CompanyIcon({ name }: { name: string }) {
  const [failed, setFailed] = useState(false);
  const initials = name.split(/\s+/).map((w) => w.match(/[\p{L}\p{N}]/u)?.[0] ?? "").join("").slice(0, 2).toUpperCase();
  return (
    <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-control border border-border bg-surface-2 text-sm font-semibold text-muted-foreground" aria-hidden="true">
      {!name ? (
        <Building2 className="size-5" />
      ) : failed ? (
        initials
      ) : (
        <Image src={`/api/company-icon?name=${encodeURIComponent(name)}`} alt="" width={28} height={28} unoptimized onError={() => setFailed(true)} />
      )}
    </span>
  );
}
