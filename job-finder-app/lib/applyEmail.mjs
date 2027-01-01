// Easy Apply: finds the address to apply to in a job post, and builds the email and its links.

const EMAIL = /[a-z0-9][a-z0-9._%+-]*@(?:[a-z0-9-]+\.)+[a-z]{2,}/gi;
/** Addresses that are never for applications. */
const NOT_FOR_APPLYING = /^(no-?reply|do-?not-?reply|privacy|legal|abuse|press|media|billing|sales|support|webmaster|dpo|unsubscribe|.*accommodations?)@/i;
const FILE_OR_SAMPLE = /\.(png|jpe?g|gif|svg|webp|css|js)$|@(example|domain|email)\.com$/i;
const HIRING = /^(hr|jobs?|careers?|recruit\w*|recruiters?|talent\w*|hiring|apply|applications?|people|resumes?|cv)\b/i;

/** Addresses written in the job post, hiring ones first. Never guessed. @param {string} text @returns {string[]} */
export function findEmails(text) {
  const found = [...new Set((text.match(EMAIL) ?? []).map((e) => e.toLowerCase()))].filter((e) => !NOT_FOR_APPLYING.test(e) && !FILE_OR_SAMPLE.test(e));
  return found.sort((a, b) => Number(HIRING.test(b)) - Number(HIRING.test(a)));
}

/**
 * The email without AI: only facts from the profile.
 * @param {{name: string, headline: string, yearsExperience: number | null}} profile
 * @param {{title: string, company: string}} job
 * @param {string[]} skills the candidate's skills this job mentions
 */
export function templateEmail(profile, job, skills) {
  const years = profile.yearsExperience;
  const about = [
    profile.headline && `My background: ${profile.headline.replace(/\.$/, "")}.`,
    years ? `I have ${years} ${years === 1 ? "year" : "years"} of experience.` : "",
    skills.length ? `My skills that match this role include ${skills.slice(0, 6).join(", ")}.` : "",
  ].filter(Boolean);
  return {
    subject: `Application for ${job.title}${profile.name ? ` - ${profile.name}` : ""}`,
    body: [
      "Dear Hiring Team,",
      `I would like to apply for the ${job.title} position${job.company ? ` at ${job.company}` : ""}.`,
      about.join(" "),
      "I have attached my resume, and I would welcome the chance to talk about the role. Thank you for your time.",
      `Best regards,${profile.name ? `\n${profile.name}` : ""}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
  };
}

const q = ({ to, subject, body }, subjectKey = "subject") =>
  `to=${encodeURIComponent(to.trim())}&${subjectKey}=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

/**
 * Where the visitor can write from. Each link opens a filled-in draft; none of them sends.
 * @type {Record<string, {name: string, button: string, url: (mail: {to: string, subject: string, body: string}) => string}>}
 */
export const MAILBOXES = {
  gmail: { name: "Gmail, or company email on Google", button: "Open in Gmail", url: (m) => `https://mail.google.com/mail/?view=cm&fs=1&${q(m, "su")}` },
  outlook: { name: "Outlook or Hotmail (personal)", button: "Open in Outlook", url: (m) => `https://outlook.live.com/mail/0/deeplink/compose?${q(m)}` },
  office: { name: "Company email on Microsoft 365", button: "Open in Outlook", url: (m) => `https://outlook.office.com/mail/deeplink/compose?${q(m)}` },
  yahoo: { name: "Yahoo Mail", button: "Open in Yahoo", url: (m) => `https://compose.mail.yahoo.com/?${q(m)}` },
  app: {
    name: "Other email (use my email app)",
    button: "Open email app",
    url: ({ to, subject, body }) =>
      `mailto:${encodeURIComponent(to.trim()).replace(/%40/g, "@")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, "\r\n"))}`,
  },
};
