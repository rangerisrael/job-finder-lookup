import type { Metadata } from "next";
import { SavedJobs } from "@/components/SavedJobs";

export const metadata: Metadata = { title: "Saved jobs" };

export default function Page() {
  return <SavedJobs />;
}
