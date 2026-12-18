import { addWatch, removeWatch, watchesFor, newId } from "@/lib/store";

export const runtime = "nodejs";

// POST {url, email, score}: start weekly re-checks.
export async function POST(req: Request) {
  const { url, email, score } = await req.json().catch(() => ({}));
  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200)
    return Response.json({ error: "That email doesn't look right." }, { status: 400 });
  try {
    new URL(url);
  } catch {
    return Response.json({ error: "Missing website address." }, { status: 400 });
  }
  try {
    const mine = await watchesFor(email);
    if (mine.some((w) => w.url === url)) return Response.json({ ok: true });
    if (mine.length >= 5) return Response.json({ error: "You're already watching 5 sites. Unsubscribe from one first." }, { status: 400 });
    await addWatch({ token: newId(16), url, email, last: Number(score) || 0, created: new Date().toISOString() });
  } catch (e) {
    console.error("[watch]", e);
    return Response.json({ error: "Couldn't save that. Try again in a minute." }, { status: 500 });
  }
  return Response.json({ ok: true });
}

// GET ?unsub=<token>: one-click unsubscribe from the email link.
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("unsub");
  if (token && /^[a-z0-9]{16}$/.test(token)) await removeWatch(token).catch((e) => console.error("[unsub]", e));
  return new Response(
    `<!doctype html><meta name="viewport" content="width=device-width"><title>Unsubscribed</title><body style="font:18px/1.5 system-ui;max-width:32rem;margin:15vh auto;padding:0 1rem"><h1>You're unsubscribed.</h1><p>We won't email you about that site again.</p></body>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}
