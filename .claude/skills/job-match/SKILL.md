---
name: job-match
description: Compare the user's resume with one job's full description, requirement by requirement, and say whether to apply. Use when the user asks if a job fits them, wants a match score or gap analysis, or picks a job from the shortlist.
---

# Job Match

Needs `output/candidate_profile.md` and one job: a number from `output/jobs.md`, a link, or pasted text.

## Steps

1. **Get the full description.** Use `job-search`'s `--read` command. If the site can't be read, ask the user to paste it. Don't score from the preview alone.
2. **List the requirements**, split into must-have and nice-to-have, as the post words them.
3. **Check each one against the resume**:
   - **Met**: quote the resume line that proves it
   - **Partly**: related experience; say what is missing
   - **Not shown**: the resume doesn't mention it. The user may still have it, so ask about must-haves.
4. **Score**: must-haves 70 points, nice-to-haves 20, level and location 10. Met counts full, partly counts half.
5. **Decide**: 75 or more, apply. 50-74, apply if the gaps can be explained. Under 50, skip. A hard blocker (work permit, licence, on-site in another country) means skip at any score.

## Output
Save to `output/matches/<company>-<title>.md`: decision and score first, then the requirement table, blockers, and questions for the user. In chat, give the decision, the score and the top gaps.

If the answer is apply, offer `application-kit`.
