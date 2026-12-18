import { saveReport, newId } from "@/lib/store";
import type { Report, View } from "@/lib/types";

export const runtime = "nodejs";

const img = (s: unknown) => typeof s === "string" && /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
const okView = (v: View) => v && img(v.shot) && (v.fixedShot === null || img(v.fixedShot)) && Array.isArray(v.issues);

// Saves a report so it can be opened at /r/<id>.
export async function POST(req: Request) {
  const body = await req.text();
  if (body.length > 25_000_000) return Response.json({ error: "That report is too big to share." }, { status: 413 });
  let r: Report;
  try {
    r = JSON.parse(body);
  } catch {
    return Response.json({ error: "Bad report." }, { status: 400 });
  }
  if (!r?.host || !okView(r.desktop) || !okView(r.mobile)) return Response.json({ error: "Bad report." }, { status: 400 });
  const id = newId();
  try {
    await saveReport(id, body, { host: r.host, score: r.score });
  } catch (e) {
    console.error("[share]", e);
    return Response.json({ error: "Couldn't save the report. Try again." }, { status: 500 });
  }
  return Response.json({ id });
}
