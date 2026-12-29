/**
 * Finds a company's website icon from its name. Clearbit's free suggest API gives the domain and
 * Google's favicon service gives the image. Only an exact name match counts: a missing icon is
 * better than another company's.
 */
const simplify = (s: string) =>
  s
    .toLowerCase()
    .replace(/\b(inc|llc|ltd|corp|corporation|co|company|limited|philippines|ph|group)\b\.?/g, "")
    .replace(/[^a-z0-9]/g, "");

const domains = new Map<string, Promise<string | null>>();

async function lookUp(name: string): Promise<string | null> {
  const res = await fetch(`https://autocomplete.clearbit.com/v1/companies/suggest?query=${encodeURIComponent(name)}`, { signal: AbortSignal.timeout(6_000) });
  if (!res.ok) throw new Error(`suggest ${res.status}`);
  const list = (await res.json()) as { name: string; domain: string }[];
  return list.find((c) => simplify(c.name) === simplify(name))?.domain ?? null;
}

export async function companyIcon(name: string): Promise<{ body: ArrayBuffer; type: string } | null> {
  const id = simplify(name);
  if (id.length < 2) return null;
  let domain = domains.get(id);
  if (!domain) {
    if (domains.size > 2000) domains.clear();
    domain = lookUp(name);
    domains.set(id, domain);
    domain.catch(() => domains.delete(id)); // a failed lookup may work next time
  }
  try {
    const d = await domain;
    if (!d) return null;
    const res = await fetch(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(d)}&sz=64`, { signal: AbortSignal.timeout(6_000) });
    const type = res.headers.get("content-type") ?? "";
    return res.ok && /^image\/(png|jpeg|x-icon|webp|gif)/.test(type) ? { body: await res.arrayBuffer(), type } : null;
  } catch {
    return null;
  }
}
