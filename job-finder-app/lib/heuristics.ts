import { hasTerm } from "./jobs.mjs";
import type { Profile } from "./types";

/** Resume parsing without an AI key: finds known skills and job titles in the text. */
const SKILLS = [
  // IT
  "JavaScript", "TypeScript", "React", "React Native", "Next.js", "Node.js", "Express", "NestJS", "Vue", "Angular", "Svelte", "Tailwind",
  "PHP", "Laravel", "WordPress", "Python", "Django", "FastAPI", "Java", "Spring Boot", "Kotlin", "Swift", "Flutter", "C#", ".NET", "C++", "Go", "Rust", "Ruby on Rails",
  "PostgreSQL", "MySQL", "MongoDB", "Redis", "SQL", "Supabase", "Firebase", "GraphQL", "Docker", "Kubernetes", "AWS", "Azure", "GCP", "Terraform", "NGINX", "Linux", "CI/CD", "Git", "Jest", "Cypress", "Selenium", "Figma",
  // Other fields
  "Excel", "Power BI", "Tableau", "Salesforce", "SAP", "QuickBooks", "Xero", "Bookkeeping", "Accounting", "Payroll", "Auditing", "Recruitment", "Customer Service", "Technical Support", "Data Entry",
  "SEO", "Google Ads", "Social Media", "Content Writing", "Copywriting", "Email Marketing", "Photoshop", "Illustrator", "Premiere Pro", "AutoCAD", "Project Management", "Scrum", "Agile", "Sales", "Lead Generation", "Inventory", "Logistics", "Nursing", "Patient Care", "Teaching", "Cooking", "Driving",
];

const NOUNS =
  "Developer|Engineer|Programmer|Designer|Architect|Administrator|Analyst|Manager|Specialist|Assistant|Accountant|Bookkeeper|Nurse|Teacher|Tutor|Representative|Agent|Coordinator|Consultant|Supervisor|Technician|Writer|Editor|Recruiter|Scientist|Tester|Associate|Officer|Clerk|Cashier|Driver|Chef|Cook|Barista|Electrician|Mechanic|Pharmacist|Therapist|Caregiver";
// Up to three capitalised words, then a job noun: "Senior Full-Stack Developer", "Virtual Assistant".
const TITLE = new RegExp(`(?:(?:[A-Z][A-Za-z.+#/-]*|\\.NET)[ ]+){1,3}(?:${NOUNS})\\b`, "g");

export function heuristicTitles(text: string): string[] {
  const seen = new Map<string, string>();
  for (const [m] of text.matchAll(TITLE)) {
    const t = m.replace(/\s+/g, " ").trim();
    if (!seen.has(t.toLowerCase())) seen.set(t.toLowerCase(), t);
  }
  return [...seen.values()].slice(0, 3);
}

export function heuristicProfile(text: string): Profile {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const titles = heuristicTitles(text);
  const years = text.match(/(\d{1,2})\+?\s*(?:years|yrs)/i);
  return {
    // A PDF can come out as one long line; then there is no safe way to tell where the name ends.
    name: lines[0] && lines[0].length <= 50 ? lines[0] : "",
    headline: titles[0] ?? "",
    yearsExperience: years ? Number(years[1]) : null,
    skills: SKILLS.filter((s) => hasTerm(text, s)),
    titles,
    summary: "",
  };
}
