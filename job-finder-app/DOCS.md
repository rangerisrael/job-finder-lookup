# JobMate: how it works

1. **Resume** (`app/api/resume`): extracts the text and finds job titles, skills and years. Uses the visitor's AI key if there is one, else keyword rules (`lib/heuristics.ts`). Nothing is stored.
2. **Search** (`app/api/jobs`, `lib/jobs.mjs`): starts by itself after the scan. "Search in" picks Google, the free boards (`lib/freeBoards.mjs`), or both. Up to 3 queries for each title: LinkedIn, local job boards, and Greenhouse/Lever/Ashby. Results are deduplicated, scored and sorted. The `job-search` skill uses the same file.
3. **Full description** (`app/api/job-details`, `lib/jobDetails.mjs`): when a job is clicked. Kept in memory until the page is reloaded, so each is paid for once.
4. **Company icon** (`app/api/company-icon`): name → domain (Clearbit suggest) → favicon (Google). Initials if there is no exact match.

## Easy Apply

The button on each job opens a form with an application email (`components/ApplyDialog.tsx`). It shows once a resume has been read.

1. Reads the full description, like opening the job does (same Serper credits, paid once).
2. Fills in the recruiter's email if the post shows one (`findEmails` in `lib/applyEmail.mjs`). It is never guessed.
3. The visitor's AI key writes the subject and message from the resume and description (`app/api/apply-email`). Without a key, it is a basic template, or "Write with Claude" copies the resume and job as a message (`lib/claudePrompts.mjs`) to paste into the visitor's own Claude chat.
4. The visitor edits it, then opens it in Gmail, Outlook, Microsoft 365, Yahoo or their email app (`MAILBOXES`), attaches the resume and sends it. The app sends nothing itself.

For sites that can't be read (see Scraping), the visitor can paste the description into the form.

## Saved jobs

`/saved` (`components/SavedJobs.tsx`) lists the jobs saved in this browser (`localStorage`), 10 on a page. It uses the same search and filters as the results, plus All / To apply / Applied. Going there and back keeps the search results (Next.js keeps the page hidden). Easy Apply shows there once a resume has been read in the same visit (`lib/candidate.ts`, in memory only).

## Use it from Claude (MCP)

Claude does the thinking on the person's own Claude plan, so no AI key is needed. The website is separate and still uses the visitor's AI key. The tools are in `mcp/tools.mjs`. None of them sends email or sees jobs saved in the browser.

| | Online | Local |
|---|---|---|
| File | `app/api/mcp/route.ts` | `mcp/server.mjs` |
| For | anyone, once the site is deployed | you, in Claude Code on this computer |
| Connect | `/connect` shows the address and steps | approve `jobmate` in `/mcp` (set up in `.mcp.json`) |
| Jobs | free job boards only | free boards, or Google with `SERPER_API_KEY` |
| Resume | attached in the chat | read from a file |

"Find jobs with Claude" on the website copies the search and resume as a message (`lib/claudePrompts.mjs`) and opens Claude. The website can't tell whether the visitor has connected JobMate, so the message tells Claude to point them to `/connect` if not.

The online one has no login and stores nothing. It never uses `SERPER_API_KEY`. Claude reaches it from Anthropic's servers, so it needs a public https address; `localhost` works only in Claude Code. Searches are capped for each running server instance, not for each person: those requests share Anthropic's addresses. For a hard limit, add a rule in the host's firewall.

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

LinkedIn, Indeed, Glassdoor, JobStreet and SEEK are never scraped, because their terms forbid it. foundit isn't either: its site refuses automated requests. The app links to them instead. The list is `NO_SCRAPE` in `lib/jobDetails.mjs`. Check a site's terms before adding heavy use of it.

## Keys

- `SERPER_API_KEY` in `.env.local` is used for everyone who opens the app. **On a public site, visitors spend your credits.** Leave it out there, and each visitor adds their own key in the app.
- The AI key is always the visitor's own.

## What leaves the computer

- Himalayas: job titles and country. Jobicy: country
- Serper: job titles, location, and the link of a page being read
- Clearbit and Google favicons: company names and domains
- AI provider, only with an AI key: the resume text, then the profile and job previews. Easy Apply sends the resume text and that job's description
- The chosen mailbox (Gmail, Outlook, Yahoo), only when its "Open" button is pressed: the email's address, subject and message

## Checks

`npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run build`
