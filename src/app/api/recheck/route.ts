import { audit } from "@/lib/audit";
import { listWatches, updateWatch, saveReport, newId } from "@/lib/store";

export const runtime = "nodejs";
export const maxDuration = 300; // Vercel free plan maximum

// Called once a week by Vercel Cron (see vercel.json). Vercel sends the CRON_SECRET header itself.
// Needs CRON_SECRET. Sends email with Resend when RESEND_API_KEY is set.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "Set CRON_SECRET to enable re-checks." }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Not allowed." }, { status: 401 });

  const app = (process.env.APP_URL || new URL(req.url).origin).replace(/\/$/, "");
  const list = await listWatches();
  const out: string[] = [];
  for (const w of list) {
    try {
      const r = await audit(w.url);
      const before = w.last;

      if (r.score !== before) {
        const id = newId();
        await saveReport(id, JSON.stringify(r), { host: r.host, score: r.score });
        const up = r.score > before;
        await mail(
          w.email,
          `${r.host}: score ${up ? "up" : "down"} from ${before} to ${r.score}`,
          `Your page ${r.url} now scores ${r.score} out of 100 (it was ${before}).\n\n` +
            `${up ? "Nice work. " : "Something changed. "}See the full report: ${app}/r/${id}\n\n` +
            `Stop these emails: ${app}/api/watch?unsub=${w.token}`,
        );
        await updateWatch(w.token, r.score);
        out.push(`${w.url}: ${before} -> ${r.score}, emailed`);
      } else {
        await updateWatch(w.token, before);
        out.push(`${w.url}: no change (${before})`);
      }
    } catch (e) {
      out.push(`${w.url}: failed (${e instanceof Error ? e.message : e})`);
    }
  }
  return Response.json({ checked: list.length, results: out });
}

async function mail(to: string, subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[recheck] would email ${to}: ${subject}`);
    return;
  }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.MAIL_FROM || "Explain My Screen <onboarding@resend.dev>", to, subject, text }),
  });
  if (!r.ok) throw new Error(`email failed (${r.status})`);
}
