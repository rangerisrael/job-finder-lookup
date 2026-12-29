import { companyIcon } from "@/lib/companyIcon";

/** GET ?name=Acme: the company's icon, or 404 (the page then shows initials). */
export async function GET(req: Request) {
  const name = new URL(req.url).searchParams.get("name")?.trim().slice(0, 80) ?? "";
  const icon = name ? await companyIcon(name) : null;
  if (!icon) return new Response(null, { status: 404, headers: { "Cache-Control": "public, max-age=3600" } });
  return new Response(icon.body, { headers: { "Content-Type": icon.type, "Cache-Control": "public, max-age=604800" } });
}
