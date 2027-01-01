import { toast } from "sonner";

export const CLAUDE_URL = "https://claude.ai/new";

/** Copies a message and opens a new Claude chat to paste it into. False if the browser refused to copy. */
export async function askClaude(message: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(message);
  } catch {
    toast.error("Could not copy. Allow clipboard access for this site and try again.");
    return false;
  }
  window.open(CLAUDE_URL, "_blank", "noopener,noreferrer");
  return true;
}
