"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Copy, ExternalLink, KeyRound, Loader2, MessageSquareText, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { NativeSelect } from "@/components/ui/native-select";
import { describeAIProblem } from "@/lib/aiErrors";
import { aiHeaders, openAISettings, setAIProblem, useAISettings } from "@/lib/aiSettings";
import { findEmails, MAILBOXES, templateEmail } from "@/lib/applyEmail.mjs";
import { askClaude, CLAUDE_URL } from "@/lib/askClaude";
import { emailPrompt } from "@/lib/claudePrompts.mjs";
import { setSaved } from "@/lib/saved";
import { useCloseOnHide } from "@/lib/useCloseOnHide";
import type { Candidate, Job } from "@/lib/types";

/** The mailbox chosen last, remembered in this browser. */
const MAILBOX_KEY = "job-finder.mailbox";

interface Props {
  job: Job;
  candidate: Candidate;
  open: boolean;
  onClose: () => void;
  applied: boolean;
  /** Reads the job's full description; null when the site doesn't allow it or it failed. */
  loadDetails: () => Promise<{ text: string; matchedSkills: string[] } | null>;
}

/** Easy Apply: an application email for one job, ready to edit. The user sends it from their own mailbox. */
export function ApplyDialog({ job, candidate, open, onClose, applied, loadDetails }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const started = useRef(false);
  const id = useId();
  const aiKey = useAISettings()?.key ?? "";
  const hasAI = !!aiKey;
  const [busy, setBusy] = useState<"" | "reading" | "writing">("reading");
  const [to, setTo] = useState("");
  const [mail, setMail] = useState({ subject: "", body: "" });
  const [description, setDescription] = useState("");
  const [fullText, setFullText] = useState(true);
  /** `key` is the AI key that failed: once another is saved, the message no longer applies. */
  const [error, setError] = useState<{ text: string; changeKey: boolean; key: string } | null>(null);
  const [mailbox, setMailbox] = useState(() => {
    const last = localStorage.getItem(MAILBOX_KEY) ?? "";
    return last in MAILBOXES ? last : "gmail";
  });
  const [askedClaude, setAskedClaude] = useState(false);
  const [opened, setOpened] = useState(false);
  const found = findEmails(description);

  async function write(text: string) {
    setBusy("writing");
    setError(null);
    let changeKey = false;
    try {
      const res = await fetch("/api/apply-email", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...aiHeaders() },
        body: JSON.stringify({ resume: candidate.resume, title: job.title.slice(0, 300), company: job.company.slice(0, 200), description: text.slice(0, 20_000) }),
      });
      const d = await res.json();
      if (d.aiError) setAIProblem(d.aiError);
      changeKey = ["invalid_key", "quota", "rate_limit", "model"].includes(d.aiError?.kind);
      if (!res.ok) throw new Error(d.aiError ? `${describeAIProblem(d.aiError).title}.` : d.error);
      setAIProblem(null);
      setMail(d);
    } catch (e) {
      const text = e instanceof Error && e.message ? e.message : "The AI could not write the email.";
      setError({ text: `${text} Your message was not changed. ${changeKey ? "Use another key, then press Write again with AI." : "You can edit it or try again."}`, changeKey, key: aiKey });
    } finally {
      setBusy("");
    }
  }

  async function start() {
    const details = await loadDetails();
    const text = details?.text ?? job.snippet;
    setDescription(text);
    setFullText(!!details);
    setTo(findEmails(text)[0] ?? "");
    setMail(templateEmail(candidate.profile, job, details?.matchedSkills ?? job.matchedSkills));
    if (hasAI) await write(text);
    else setBusy("");
  }

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    // Once for each job: reopening keeps the edits and doesn't pay for the AI again.
    if (open && !started.current) {
      started.current = true;
      void start();
    }
  });

  useCloseOnHide(ref);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${mail.subject}\n\n${mail.body}`);
      toast.success("Email copied");
    } catch {
      toast.error("Could not copy. Select the text and copy it instead.");
    }
  }

  const ready = !busy && /^\S+@\S+\.\S+$/.test(to.trim()) && !!mail.subject.trim() && !!mail.body.trim();

  /** For people without an AI key: their own Claude chat writes it, and they paste the answer back. */
  async function writeWithClaude() {
    if (await askClaude(emailPrompt(candidate.resume, job, description))) setAskedClaude(true);
  }

  function openDraft() {
    const url = MAILBOXES[mailbox].url({ ...mail, to });
    if (mailbox === "app") window.location.href = url;
    else window.open(url, "_blank", "noopener,noreferrer");
    setOpened(true);
  }

  return (
    <dialog
      ref={ref}
      onClose={() => !ref.current?.open && onClose()}
      aria-labelledby={`${id}-title`}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(100%-2rem,42rem)] overflow-y-auto overscroll-contain max-sm:mx-0 max-sm:mt-auto max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none rounded-card glass-sheet p-0 text-fg backdrop:bg-black/50 backdrop:backdrop-blur-sm"
    >
      <div className="space-y-5 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
        <div>
          <h2 id={`${id}-title`} className="text-lg font-semibold">
            Easy Apply
          </h2>
          <p className="mt-1 text-sm break-words text-muted-foreground">{[job.title, job.company].filter(Boolean).join(" · ")}</p>
        </div>

        <p role="status" className={busy ? "flex items-center gap-2 text-sm text-muted-foreground" : "sr-only"}>
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {busy === "reading" ? "Reading the job description…" : busy ? "Writing your email…" : "Your email is ready to check."}
        </p>
        {error && error.key === aiKey && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-danger/10 p-3 text-sm text-danger">
            <p className="min-w-0 flex-1 basis-60">{error.text}</p>
            {error.changeKey && (
              <button type="button" className="btn-secondary px-4!" onClick={openAISettings}>
                <KeyRound className="size-4" aria-hidden="true" />
                Change AI key
              </button>
            )}
          </div>
        )}

        {busy !== "reading" && (
          <>
            <div>
              <label htmlFor={`${id}-to`} className="label">
                Recruiter&apos;s email
              </label>
              <input id={`${id}-to`} type="email" autoComplete="off" className="field" value={to} onChange={(e) => setTo(e.target.value)} aria-describedby={`${id}-to-hint`} />
              <span id={`${id}-to-hint`} className="hint">
                {found.length
                  ? "Found in the job post. Check that it belongs to the company before you send."
                  : "The job post doesn't show an email. Type one if you have it, or apply on the job's own page."}
              </span>
              {found.length > 1 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {found.slice(0, 4).map((e) => (
                    <button key={e} type="button" className="btn-secondary px-3! font-normal!" aria-pressed={to === e} onClick={() => setTo(e)}>
                      {e}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <label htmlFor={`${id}-subject`} className="label">
                Subject
              </label>
              <input id={`${id}-subject`} className="field" maxLength={200} disabled={!!busy} value={mail.subject} onChange={(e) => setMail({ ...mail, subject: e.target.value })} />
            </div>
            <div>
              <label htmlFor={`${id}-body`} className="label">
                Message
              </label>
              <textarea id={`${id}-body`} rows={12} maxLength={4000} className="field" disabled={!!busy} value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value })} />
              {!hasAI && <span className="hint">This is a basic template. Use Claude or an AI key to have it written for this job from your resume.</span>}
            </div>
            <details open={!fullText}>
              <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">Job description</summary>
              <label htmlFor={`${id}-job`} className="hint mb-1.5">
                {fullText ? "The email is written from this text." : "Only a short preview could be read. Open the job, copy its full description and paste it here, then write the email again."}
              </label>
              <textarea
                id={`${id}-job`}
                rows={6}
                maxLength={20_000}
                className="field"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (!to) setTo(findEmails(e.target.value)[0] ?? "");
                }}
              />
            </details>
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary" disabled={!!busy} onClick={writeWithClaude}>
                  <MessageSquareText className="size-4" aria-hidden="true" />
                  Write with Claude
                </button>
                <button type="button" className="btn-secondary" disabled={!!busy} onClick={() => (hasAI ? void write(description) : openAISettings())}>
                  <Sparkles className="size-4" aria-hidden="true" />
                  {hasAI ? "Write again with AI" : "Add AI key"}
                </button>
              </div>
              {askedClaude ? (
                <p role="status" className="rounded-control bg-brand-soft p-3 text-sm">
                  Copied. Paste it into{" "}
                  <a href={CLAUDE_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-brand underline underline-offset-2">
                    Claude
                  </a>{" "}
                  and send it. Then copy the answer and paste it over the message above.
                </p>
              ) : (
                <p className="hint">Write with Claude needs no key. It copies your resume and this job, then opens Claude for you to paste them.</p>
              )}
            </div>
          </>
        )}

        <div className="space-y-3 border-t border-border pt-5">
          <div>
            <label htmlFor={`${id}-mailbox`} className="label">
              Send with
            </label>
            <NativeSelect
              id={`${id}-mailbox`}
              value={mailbox}
              onChange={(e) => {
                setMailbox(e.target.value);
                localStorage.setItem(MAILBOX_KEY, e.target.value);
              }}
            >
              {Object.entries(MAILBOXES).map(([key, m]) => (
                <option key={key} value={key}>
                  {m.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <p className="text-sm text-muted-foreground">The email opens in your mailbox and is not sent yet. Attach your resume there, then press Send.</p>
          {opened && !applied && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-brand-soft p-3 text-sm">
              Did you send it?
              <button type="button" className="btn-secondary" onClick={() => setSaved(job, "applied")}>
                Mark as applied
              </button>
            </div>
          )}
          {applied && <p className="text-sm text-success">Marked as applied.</p>}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
            <button type="button" className="btn-secondary sm:mr-auto" onClick={onClose}>
              Close
            </button>
            <button type="button" className="btn-secondary" disabled={!!busy || !mail.body} onClick={copy}>
              <Copy className="size-4" aria-hidden="true" />
              Copy
            </button>
            <button type="button" className="btn-primary max-sm:order-first max-sm:col-span-2" disabled={!ready} onClick={openDraft}>
              <ExternalLink className="size-4" aria-hidden="true" />
              {MAILBOXES[mailbox].button}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
