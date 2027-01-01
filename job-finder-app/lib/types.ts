export interface Profile {
  name: string;
  headline: string;
  yearsExperience: number | null;
  skills: string[];
  /** Job titles to search for, best fit first. */
  titles: string[];
  summary: string;
}

/** Who is applying, for Easy Apply. Kept in memory only. */
export interface Candidate {
  profile: Profile;
  /** The resume's text. */
  resume: string;
}

export interface SearchPrefs {
  country: string;
  city: string;
  remote: boolean;
  /** Only jobs Google saw within this many days. */
  days: number;
  source: SearchSource;
}

/** google = Serper (credits) · free = Himalayas, Jobicy, RemoteOK (remote jobs only) */
export type SearchSource = "all" | "google" | "free";

export interface Job {
  id: string;
  title: string;
  company: string;
  /** City or region, when the result title shows one. */
  place: string;
  url: string;
  source: string;
  snippet: string;
  date: string;
  ageDays: number | null;
  kind: "posting" | "page" | "listing";
  score: number;
  matchedSkills: string[];
  isRemote: boolean;
  /** From the free boards only: full text, pay, and facts for the filters. */
  description?: string;
  salary?: string;
  facts?: Record<string, string[]>;
  /** Why it fits, written by the AI when the user added a key. */
  reason?: string;
}

export interface SearchResult {
  jobs: Job[];
  queries: string[];
  creditsUsed: number;
  warnings: string[];
  rankedBy: "ai" | "keywords";
}

export interface JobFilters {
  text: string;
  minScore: number;
  /** Days; 0 = any date. */
  maxAge: number;
  salary: boolean;
  hideApplied: boolean;
  /** Group id → chosen values. */
  picked: Record<string, string[]>;
  /** "saved" keeps the order given: most recently saved first. */
  sort: "match" | "newest" | "company" | "saved";
}
