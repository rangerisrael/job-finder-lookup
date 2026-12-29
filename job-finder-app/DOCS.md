# JobMate: how it works

1. **Resume** (`app/api/resume`): extracts the text and finds job titles, skills and years. Uses the visitor's AI key if there is one, else keyword rules (`lib/heuristics.ts`). Nothing is stored.
2. **Search** (`app/api/jobs`, `lib/jobs.mjs`): starts by itself after the scan. "Search in" picks Google, the free boards (`lib/freeBoards.mjs`), or both. Up to 3 queries for each title: LinkedIn, local job boards, and Greenhouse/Lever/Ashby. Results are deduplicated, scored and sorted. The `job-search` skill uses the same file.
3. **Full description** (`app/api/job-details`, `lib/jobDetails.mjs`): when a job is clicked. Kept in memory until the page is reloaded, so each is paid for once.
4. **Company icon** (`app/api/company-icon`): name → domain (Clearbit suggest) → favicon (Google). Initials if there is no exact match.

## Free job boards

Himalayas (one request for each title), Jobicy and RemoteOK (one request each). Remote jobs only, with full descriptions. A job is kept only if it is open to the chosen country and has more than half of the title's words. Answers are reused for 15 minutes. Their terms ask for a link to their page and their name, which each job shows; don't repost their jobs to other job sites.

## MockMate

"Practice interview" opens MockMate in a new tab with the job title, company, level and description filled in (`lib/mockmate.mjs`). They travel after the `#` in the link, so they don't reach a server log. The resume isn't sent. The description is the full text once the job has been opened, else Google's preview. Use `NEXT_PUBLIC_MOCKMATE_URL` to point at another MockMate.

## Match score (keywords)

Title 50, skills 30, location 10, freshness 10. Minus 20 for the wrong level, minus 15 for the wrong country. For Google results it sees only the title and preview; for the free boards, the full description. With an AI key, the AI re-scores the top 25 and gives a reason.

## Filters

`lib/filters.mjs` filters the jobs already found, in the browser, for no credits: text (`react -senior`), date, match, salary shown, work setup, level, job type, skills, location, company and website. They read only the title and Google's preview. A job that doesn't state something is under "Not stated".

## Serper credits

| Action | Credits |
|---|---|
| Search, free job boards only | 0 |
| Search with Google | 3 for each job title, up to 9 |
| Full description on Greenhouse, Lever, Ashby | 0 |
| Full description on other sites | 2 to 10 in testing |

## Scraping

LinkedIn, Indeed, Glassdoor, JobStreet and SEEK are never scraped, because their terms forbid it. The app links to them instead. The list is `NO_SCRAPE` in `lib/jobDetails.mjs`. Check a site's terms before adding heavy use of it.

## Keys

- `SERPER_API_KEY` in `.env.local` is used for everyone who opens the app. **On a public site, visitors spend your credits.** Leave it out there, and each visitor adds their own key in the app.
- The AI key is always the visitor's own.

## What leaves the computer

- Himalayas: job titles and country. Jobicy: country
- Serper: job titles, location, and the link of a page being read
- Clearbit and Google favicons: company names and domains
- AI provider, only with an AI key: the resume text, then the profile and job previews

## Checks

`npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run build`
