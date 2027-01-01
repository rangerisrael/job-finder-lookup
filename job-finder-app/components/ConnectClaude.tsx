"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";

const CONNECTORS_URL = "https://claude.ai/customize/connectors";
const EXAMPLE = "Use JobMate. Read my attached resume, find remote jobs that fit me, and write an application email for the best one.";
const nothing = () => () => {};

function CopyBox({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy. Select the text and copy it instead.");
    }
  }
  return (
    <div className="flex items-center gap-2 rounded-control border border-border bg-surface-2 p-2 pl-3.5">
      <code className="min-w-0 flex-1 text-sm break-words">{text}</code>
      <button type="button" className="btn-secondary shrink-0 px-3!" onClick={copy} aria-label={`Copy ${label}`}>
        {copied ? <Check className="size-4 text-success" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
        <span className="max-sm:hidden">{copied ? "Copied" : "Copy"}</span>
      </button>
    </div>
  );
}

/** Steps to add this site to Claude as a custom connector. */
export function ConnectClaude() {
  const origin = useSyncExternalStore(nothing, () => window.location.origin, () => "");
  const address = `${origin}/api/mcp`;
  // Claude connects from Anthropic's servers, which can't reach an address on this computer.
  const online = origin.startsWith("https://");
  const steps = [
    {
      title: "Copy the JobMate address",
      body: <CopyBox label="the JobMate address" text={address} />,
    },
    {
      title: "Add it in Claude",
      body: (
        <>
          <p className="text-sm text-muted-foreground">
            Press <b className="text-fg">Add</b>, then <b className="text-fg">Add custom connector</b>. Paste the address and press <b className="text-fg">Continue</b>. Under Sign-in method choose{" "}
            <b className="text-fg">No sign-in</b>, then press <b className="text-fg">Add</b>.
          </p>
          <a href={CONNECTORS_URL} target="_blank" rel="noopener" className="btn-primary">
            <ExternalLink className="size-4" aria-hidden="true" />
            Open Claude connectors
          </a>
        </>
      ),
    },
    {
      title: "Turn it on in a chat and ask",
      body: (
        <>
          <p className="text-sm text-muted-foreground">
            In a new chat, press <b className="text-fg">+</b>, then <b className="text-fg">Connectors</b>, and turn on JobMate. Attach your resume and send:
          </p>
          <CopyBox label="the example message" text={EXAMPLE} />
        </>
      ),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 pt-4 pb-[max(4rem,env(safe-area-inset-bottom))] sm:px-6">
      <div>
        <h1 className="text-2xl font-semibold sm:text-3xl">Connect to Claude</h1>
        <p className="mt-2 max-w-prose text-sm text-muted-foreground">
          Find jobs and write application emails in your Claude chat. It uses your own Claude plan, so you don&apos;t need an AI key or a JobMate account.
        </p>
      </div>

      {origin && !online && (
        <p role="status" className="rounded-control bg-amber-soft p-4 text-sm text-warning">
          This address works only on this computer, so the Claude website and app can&apos;t reach it. Publish JobMate first, or use Claude Code below.
        </p>
      )}

      {origin && (
        <ol className="card space-y-8">
          {steps.map((s, i) => (
            <li key={s.title} className="flex gap-4">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand" aria-hidden="true">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1 space-y-3">
                <h2 className="pt-0.5 font-semibold">{s.title}</h2>
                {s.body}
              </div>
            </li>
          ))}
        </ol>
      )}

      {origin && (
        <section className="card space-y-3" aria-labelledby="code-title">
          <h2 id="code-title" className="font-semibold">
            Using Claude Code?
          </h2>
          <p className="text-sm text-muted-foreground">Run this in a terminal instead:</p>
          <CopyBox label="the Claude Code command" text={`claude mcp add --transport http jobmate-web ${address}`} />
        </section>
      )}

      <section className="card space-y-3" aria-labelledby="know-title">
        <h2 id="know-title" className="font-semibold">
          Good to know
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
          <li>It searches Himalayas, Jobicy and RemoteOK, which list remote jobs only.</li>
          <li>It never sends email. Claude gives you a link that opens the finished email in your mailbox, and you press Send.</li>
          <li>JobMate receives the job titles, skills and email text Claude passes to it, and doesn&apos;t store them. Your resume file stays in Claude.</li>
          <li>On Claude&apos;s Free plan you can add one custom connector. On Team and Enterprise plans, an owner adds it first.</li>
        </ul>
      </section>
    </div>
  );
}
