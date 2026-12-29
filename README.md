# job-finder

Upload a resume and get matching job openings: a Next.js web app (JobMate) and Claude Code skills. Built from mock-agent.

## Run the app

```bash
cd job-finder-app
npm install
cp .env.example .env.local   # then add your Serper key (https://serper.dev/api-key)
npm run dev                  # http://localhost:3000
```

An AI key is optional. Add it in the app to get better resume reading and ranking. Details: [job-finder-app/DOCS.md](job-finder-app/DOCS.md).

## Use the skills

Open this folder in Claude Code, put your resume in `uploads/`, and say "scan my resume and find jobs".

| Skill | What it does |
|---|---|
| `resume-intake` | Reads the resume, writes the profile, starts the search |
| `job-search` | Searches with Serper, gives a ranked shortlist |
| `job-match` | Compares the resume with one job, says whether to apply |
| `application-kit` | Resume edits, cover letter, application tracker |
| `ui-design`, `release-manager` | Copied from mock-agent, for working on the app |

`uploads/`, `output/` and `.env.local` are git-ignored.
