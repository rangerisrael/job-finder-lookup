import { NextResponse } from "next/server";
import { z } from "zod";
import { readJob } from "@/lib/jobDetails.mjs";
import { hasTerm } from "@/lib/jobs.mjs";
import { serperKey } from "@/lib/serperKey";

const Body = z.object({ url: z.url().max(2000), skills: z.array(z.string().max(60)).max(40) });

/** POST: the full text of one job, and which of the candidate's skills it mentions. */
export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid job link." }, { status: 400 });
  try {
    const d = await readJob(body.data.url, { key: serperKey(req) });
    return NextResponse.json({ ...d, matchedSkills: body.data.skills.filter((s) => hasTerm(d.text, s)) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Could not read the job." }, { status: 502 });
  }
}
