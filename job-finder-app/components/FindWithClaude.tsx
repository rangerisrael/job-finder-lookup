"use client";

import { MessageSquareText } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { askClaude } from "@/lib/askClaude";
import { findJobsPrompt } from "@/lib/claudePrompts.mjs";

type Search = Omit<Parameters<typeof findJobsPrompt>[0], "connectUrl">;

/** Job search in the visitor's own Claude chat, through the JobMate connector: no Serper or AI key. */
export function FindWithClaude({ search, label = "Find jobs with Claude" }: { search: Search; label?: string }) {
  const router = useRouter();
  async function open() {
    if (!(await askClaude(findJobsPrompt({ ...search, connectUrl: `${window.location.origin}/connect` })))) return;
    toast.success("Copied. Paste it into Claude", {
      description: search.resume ? "Turn on JobMate under + and Connectors, then send." : "Turn on JobMate under + and Connectors, attach your resume, then send.",
      id: "find-with-claude", // pressing twice updates the message instead of stacking another
      duration: 15_000,
      action: { label: "Connect JobMate", onClick: () => router.push("/connect") },
    });
  }
  return (
    <button type="button" className="btn-secondary max-sm:px-4!" onClick={open}>
      <MessageSquareText className="size-4" aria-hidden="true" />
      {label}
    </button>
  );
}
