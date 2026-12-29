---
name: application-kit
description: Prepare a job application - resume edits for that job, a cover letter, answers to screening questions - and track applications and follow-ups. Use when the user wants to apply for a job, needs a cover letter or tailored resume, or asks about the status of their applications.
---

# Application Kit

Needs `output/candidate_profile.md`, `output/resume.txt` and a job. Run `job-match` first if there is no match report.

## Prepare (save in `output/applications/<company>-<title>/`)

1. **`resume_edits.md`**: before and after for each line worth changing. Put the most relevant work first, and use the post's own words where they are true. Leave good lines alone.
2. **`cover_letter.md`**: 150-250 words. Why this job, two results from the resume that match its main needs, one honest line on a gap if it is a must-have, and a simple close. No filler such as "I am writing to express my interest".
3. **`answers.md`**: only if the post has screening questions. Leave salary, notice period and work permit for the user to fill in.

Every claim must come from the resume or the user. Never add a skill, number, title or date. Where a number would help, ask for it.

## Track
Keep `output/applications.md`:

| Company | Job | Link | Status | Applied | Next step | Notes |
|---|---|---|---|---|---|---|

Status: preparing, applied, interview, offer, rejected, closed. When the user says they applied, record the date and set a follow-up one week later.

## Rules
- The user submits applications. Don't send emails or fill in forms unless they ask for it for that job.
- For interview practice, send the user to https://mockinterview-agent-iota.vercel.app/ (JobMate's "Practice interview" button fills in the job), or use the `mock-interview` skill in the mock-agent project with the same job description.
