export const runtime = "nodejs";
export const maxDuration = 300; // Vercel free plan maximum

// Simple in-memory limit: 6 audits per IP per 10 minutes.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 600_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 6;
}

// Known problems the visitor can act on. Anything else gets a generic message.
const friendly = /^(That doesn.t|Only http|We couldn.t|We can only|The website took|The website answered|Paste a|That.s a lot)/;

// Streams progress as lines of JSON: {step}, then {report} or {error}.
export async function POST(req: Request) {
  const { url } = await req.json().catch(() => ({ url: "" }));
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  const enc = new TextEncoder();

  const stream = new ReadableStream({
    async start(c) {
      const send = (o: object) => c.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      try {
        if (!url || typeof url !== "string") throw new Error("Paste a website address first.");
        if (limited(ip)) throw new Error("That's a lot of checks. Wait a few minutes and try again.");
        const { audit } = await import("@/lib/audit");
        const report = await audit(url.trim(), (step) => send({ step }));
        send({ report });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (!friendly.test(msg)) console.error("[audit]", msg);
        send({ error: friendly.test(msg) ? msg : "Our checker had a problem with that page. Try again, or try another site." });
      }
      c.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
}
