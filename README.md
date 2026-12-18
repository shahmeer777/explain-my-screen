# Explain My Screen

Paste a link. It opens the page on a laptop and a phone, pins every problem on the real screenshot, shows the page fixed, and lets you see it through other people's eyes.

## Run it

```
npm install
npx playwright install chromium
npm run dev
```

On this Windows PC, Application Control blocks some native files, so:
- `scripts/next.mjs` runs Next.js with its WebAssembly compiler (slower first load).
- The checker falls back to your installed Chrome or Edge.

Neither is needed on a normal Linux server.

## Features

| Feature | Where |
| --- | --- |
| Pin replay, laptop and phone | `src/components/ReportView.tsx`, `src/lib/audit.ts` |
| See it fixed (before/after slider) | `applyFixes` in `src/lib/collect.ts` |
| Through their eyes (colour blind, blur, slow 3G, screen reader) | `src/components/Eyes.tsx` |
| First 5 seconds | `src/components/FiveSeconds.tsx` |
| Rage clicks and small tap targets | `collect` in `src/lib/collect.ts` |
| Compare with a competitor | `src/components/Compare.tsx` |
| Share link `/r/<id>` | `src/app/api/share`, `src/app/r/[id]` |
| Score card image | `ScoreCard` in `src/components/ShareBox.tsx` |
| Weekly re-check emails | `src/app/api/watch`, `src/app/api/recheck`, `.github/workflows/recheck.yml` |

## Settings (all optional)

See `.env.example`. With nothing set, shared reports and the watch list are saved in `./.data`. Set the two Turso values to use the database instead (tables are created automatically).
For hosting (Vercel), Turso is required, since Vercel has no lasting disk. For real emails, set `RESEND_API_KEY`
(the default `onboarding@resend.dev` sender can only email your own Resend account address until you add a domain).
