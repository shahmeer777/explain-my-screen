import { chromium, devices, type Browser } from "playwright";
import { readFileSync } from "node:fs";
import path from "node:path";
import { lookup } from "node:dns/promises";
import net from "node:net";
import sharp from "sharp";
import { collect, applyFixes } from "./collect";
import type { Device, FoldCheck, Issue, ReadItem, Rect, Report, View } from "./types";

const SETUP = {
  // About 10 screens each. Chrome caps a screenshot at 16,384 device pixels.
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, maxH: 8000 },
  mobile: { ...devices["iPhone 13"], deviceScaleFactor: 2, maxH: 7600 },
} as const;

let axeCache = "";
function axeSrc() {
  // Read from disk on first use; bundlers can't follow require.resolve here.
  axeCache ||= readFileSync(path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js"), "utf8");
  return axeCache;
}

let browser: Browser | null = null;
async function getBrowser() {
  if (browser?.isConnected()) return browser;
  // Vercel (and other serverless hosts): a slim Chrome built for Lambda.
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    const { default: lambda } = await import("@sparticuz/chromium");
    browser = await chromium.launch({ executablePath: await lambda.executablePath(), args: lambda.args, headless: true });
    return browser;
  }
  // Bundled Chromium first (servers). Some Windows machines block it with
  // Application Control, so fall back to the signed Chrome or Edge.
  let last: unknown;
  // On Windows go straight to the signed browsers, so Windows Security never
  // flags the bundled one.
  const order = process.platform === "win32" ? ["chrome", "msedge", undefined] : [undefined, "chrome", "msedge"];
  for (const channel of order) {
    try {
      browser = await chromium.launch({ channel });
      return browser;
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

function privateIp(ip: string) {
  if (net.isIPv6(ip)) return ip === "::1" || /^f[cd]|^fe80/i.test(ip) || ip.startsWith("::ffff:127.");
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

export async function checkUrl(raw: string) {
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
  } catch {
    throw new Error("That doesn't look like a web address.");
  }
  if (!/^https?:$/.test(u.protocol)) throw new Error("Only http and https addresses work.");
  const { address } = await lookup(u.hostname).catch(() => {
    throw new Error("We couldn't find that website. Check the spelling.");
  });
  if (privateIp(address)) throw new Error("We can only check public websites.");
  return u;
}

export async function audit(raw: string, step: (s: string) => void = () => {}): Promise<Report> {
  step("Finding the website");
  const u = await checkUrl(raw);
  const b = await getBrowser();
  step("Opening the page on a laptop and a phone");
  const [desktop, mobile] = await Promise.all([runView(b, u, "desktop", step), runView(b, u, "mobile", () => {})]);
  return {
    url: u.href,
    host: u.hostname.replace(/^www\./, ""),
    date: new Date().toISOString(),
    score: Math.round((desktop.score + mobile.score) / 2),
    desktop,
    mobile,
  };
}

async function runView(b: Browser, u: URL, device: Device, step: (s: string) => void): Promise<View> {
  const { maxH, ...ctxOpts } = SETUP[device];
  // bypassCSP: many sites block inline scripts, which axe-core needs.
  const ctx = await b.newContext({ ...ctxOpts, bypassCSP: true });
  const page = await ctx.newPage();
  const sizes = new Map<string, number>();
  let bytes = 0;
  let requests = 0;
  page.on("response", async (r) => {
    requests++;
    try {
      const len = Number(r.headers()["content-length"]) || (await r.body()).length;
      bytes += len;
      if (r.request().resourceType() === "image") sizes.set(r.url(), len);
    } catch {}
  });

  try {
    const t0 = Date.now();
    // Wait for the content first, then give slow extras (ads, trackers) up to
    // 20 s more. A slow page is a result, not a failure.
    const res = await page.goto(u.href, { waitUntil: "domcontentloaded", timeout: 45000 }).catch(() => null);
    if (!res) throw new Error("The website took too long or refused to open.");
    if (res.status() >= 400) throw new Error(`The website answered with an error (${res.status()}). Check the address.`);
    await page.waitForLoadState("load", { timeout: 20000 }).catch(() => {});
    // The browser's own timer; falls back to wall clock if it's missing.
    const navMs = await page
      .evaluate(() => (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming)?.loadEventEnd || 0)
      .catch(() => 0);
    const loadMs = Math.round(navMs || Date.now() - t0);
    step("Scrolling to load every image");
    await page.waitForTimeout(800);
    await page.evaluate(async (max) => {
      for (let y = 0; y < Math.min(document.body.scrollHeight, max); y += 700) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
      window.scrollTo(0, 0);
    }, maxH);
    await page.waitForTimeout(500);

    step("Checking contrast, labels and words");
    await page.addScriptTag({ content: axeSrc() });
    step("Reading it like a screen reader");
    const found = await page.evaluate(collect, { sizes: Object.fromEntries(sizes), maxH, mobile: device === "mobile" });

    step("Taking a full screenshot");
    const width = ctxOpts.viewport.width;
    const height = Math.max(ctxOpts.viewport.height, found.height);
    const shot = await webp(await page.screenshot({ type: "jpeg", quality: 90, fullPage: true, clip: { x: 0, y: 0, width, height } }));

    step("Fixing what we can and taking an after shot");
    const fixes = await page.evaluate(applyFixes);
    let fixedShot: string | null = null;
    let fixedHeight = height;
    if (fixes.length) {
      await page.waitForTimeout(200);
      fixedHeight = Math.max(ctxOpts.viewport.height, Math.min(await page.evaluate(() => document.documentElement.scrollHeight), maxH));
      const buf = await webp(await page.screenshot({ type: "jpeg", quality: 90, fullPage: true, clip: { x: 0, y: 0, width, height: fixedHeight } }));
      fixedShot = "data:image/webp;base64," + buf.toString("base64");
    }

    const stats = { loadMs, bytes, requests, est3g: Math.round((0.56 * Math.ceil(requests / 6) + bytes / 180000) * 10) / 10 };
    const { issues, good } = buildIssues(found, stats, device, height);
    return {
      device, width, height, fullHeight: found.fullHeight, fixedHeight, fixes, stats, issues, good,
      shot: "data:image/webp;base64," + shot.toString("base64"),
      fixedShot,
      score: Math.max(0, 100 - issues.reduce((s, i) => s + i.points, 0)),
      fold: { height: ctxOpts.viewport.height, checks: found.fold as FoldCheck[] },
      reading: found.reading as ReadItem[],
    };
  } finally {
    await ctx.close();
  }
}

type Found = Awaited<ReturnType<typeof collect>>;

function buildIssues(f: Found, stats: View["stats"], device: Device, shotH: number) {
  const issues: Issue[] = [];
  const add = (i: Omit<Issue, "id">) => issues.push({ ...i, id: "" });
  const ax = f.ax as Record<string, { count: number; rect: Rect | null; extra?: string }>;
  const plural = (n: number, a: string, b = a + "s") => `${n} ${n === 1 ? a : b}`;
  const r = (x: unknown) => (x as Rect | null) ?? null;
  const phone = device === "mobile";
  const { loadMs, bytes, requests } = stats;

  if (ax["color-contrast"]) {
    const a = ax["color-contrast"];
    add({ kind: "contrast", count: a.count, rect: a.rect, points: Math.min(12, 4 + a.count), fixed: true,
      title: "Text is hard to see",
      note: `${plural(a.count, "piece")} of text blend into the background${a.extra ? ` (contrast ${a.extra}:1, it should be at least 4.5:1)` : ""}. People on phones in sunlight will miss it.`,
      fix: "Make the text darker or the background lighter." });
  }
  if (f.heavy) add({ kind: "image", count: f.heavy, rect: r(f.heavyRect), points: Math.min(14, 5 + f.heavy * 2),
    title: "Images are too heavy",
    note: `${plural(f.heavy, "image")} weigh over 300 KB. The biggest is ${f.heavyKB} KB, which slows the page on mobile data.`,
    fix: "Save images as WebP and resize them to the size they're shown at." });
  if (ax["image-alt"]) add({ kind: "alt", count: ax["image-alt"].count, rect: ax["image-alt"].rect, points: Math.min(8, 3 + ax["image-alt"].count),
    title: "Images have no description",
    note: `${plural(ax["image-alt"].count, "image")} have no alt text. Screen readers and Google can't tell what they show.`,
    fix: "Add a short alt text that says what is in each picture." });
  if (f.vg) add({ kind: "words", count: f.vg, rect: r(f.vgRect), points: Math.min(7, 3 + f.vg), fixed: true,
    title: "Links don't say where they go",
    note: `"${f.vgText}" appears ${plural(f.vg, "time")}. Out of context, nobody knows what it opens.`,
    fix: 'Name the destination, for example "See our prices".' });
  for (const k of ["link-name", "button-name"] as const) if (ax[k]) add({ kind: "name", count: ax[k].count, rect: ax[k].rect, points: Math.min(8, 3 + ax[k].count),
    title: k === "link-name" ? "Links with no name" : "Buttons with no name",
    note: `${plural(ax[k].count, k === "link-name" ? "link" : "button")} have no readable label, often an icon on its own. Screen readers just say "link" or "button".`,
    fix: "Add visible text or an aria-label." });
  if (ax["label"]) add({ kind: "name", count: ax["label"].count, rect: ax["label"].rect, points: 6,
    title: "Form fields have no label",
    note: `${plural(ax["label"].count, "field")} rely on placeholder text only. It vanishes as soon as people type.`,
    fix: "Put a real label above each field." });
  if (f.small) add({ kind: "text", count: f.small, rect: r(f.smallRect), points: Math.min(7, 2 + Math.ceil(f.small / 5)), fixed: true,
    title: "Some text is tiny",
    note: `${plural(f.small, "block")} of text are smaller than 12px (the smallest is ${Math.round(f.smallPx * 10) / 10}px). Hard to read without zooming.`,
    fix: "Use at least 14px for small print and 16px for body text." });
  if (f.longP) add({ kind: "words", count: f.longP, rect: r(f.longRect), points: Math.min(6, 2 + f.longP),
    title: "Walls of text",
    note: `${plural(f.longP, "paragraph")} run long (up to ${f.longWords} words in one go). People skim, so most of it goes unread.`,
    fix: "Split into short sentences of 20 words or less." });
  if (f.fake) add({ kind: "rage", count: f.fake, rect: r(f.fakeRect), points: Math.min(8, 3 + f.fake),
    title: "Looks like a button, isn't one",
    note: `"${f.fakeText}" is styled like a button but nothing happens when you click it. ${f.fake > 1 ? `${f.fake} spots like this. ` : ""}This is where rage clicks start.`,
    fix: "Make it a real link or button, or remove the button styling." });
  if (f.underl) add({ kind: "rage", count: f.underl, rect: r(f.underlRect), points: Math.min(6, 2 + f.underl), fixed: true,
    title: "Underlined text that isn't a link",
    note: `"${f.underlText}" is underlined, so people try to click it. ${f.underl > 1 ? `${f.underl} spots like this.` : ""}`.trim(),
    fix: "Only underline links. Use bold for emphasis instead." });
  if (f.taps) add({ kind: "tap", count: f.taps, rect: r(f.tapRect), points: Math.min(8, 3 + Math.ceil(f.taps / 3)),
    title: "Buttons too small for thumbs",
    note: `${plural(f.taps, "link or button", "links or buttons")} are smaller than 32px. Thumbs miss them and hit the wrong thing.`,
    fix: "Make every tap target at least 44 by 44 pixels." });
  if (loadMs > 3000) add({ kind: "speed", count: 1, rect: null, points: Math.min(15, Math.round((loadMs - 3000) / 400) + 5),
    title: "The page is slow to load",
    note: `It took ${(loadMs / 1000).toFixed(1)} s to load (${(bytes / 1048576).toFixed(1)} MB, ${requests} files). Many visitors leave after 3 s.`,
    fix: "Cut unused scripts, compress images, and turn on caching." });
  if (f.h1 !== 1) add({ kind: "basics", count: 1, rect: null, points: 3,
    title: f.h1 ? "More than one main heading" : "No main heading",
    note: f.h1 ? `There are ${f.h1} H1 headings. Google and screen readers expect one.` : "The page has no H1. Google and screen readers use it to know what the page is about.",
    fix: "Use exactly one H1 for the page's main title." });
  if (!f.meta) add({ kind: "basics", count: 1, rect: null, points: 3,
    title: "No search description",
    note: "There's no meta description, so Google makes one up from random text on the page.",
    fix: "Write a 150 character summary in a meta description tag." });
  if (!f.viewport) add({ kind: "basics", count: 1, rect: null, points: phone ? 12 : 4,
    title: "Not set up for phones",
    note: "The page has no viewport tag, so phones show it shrunk down.",
    fix: 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.' });
  if (ax["html-has-lang"]) add({ kind: "basics", count: 1, rect: null, points: 2,
    title: "Language not set", note: "The page doesn't say what language it's in, so screen readers may read it with the wrong accent.",
    fix: 'Add lang="en" (or your language) to the <html> tag.' });

  // Problems found only below the screenshot keep their place on the receipt
  // but get no pin.
  for (const i of issues) if (i.rect && i.rect.y + 10 > shotH) { i.rect = null; i.below = true; }

  // pins top to bottom, then page-wide items, then the ones further down
  issues.sort((a, b) => (a.rect ? a.rect.y : a.below ? 2e9 : 1e9) - (b.rect ? b.rect.y : b.below ? 2e9 : 1e9));
  issues.forEach((i, n) => (i.id = String(n + 1)));

  const good: string[] = [];
  if (loadMs <= 3000) good.push(`Loads in ${(loadMs / 1000).toFixed(1)} s`);
  if (!ax["color-contrast"]) good.push("Text is easy to see");
  if (!ax["image-alt"]) good.push("Images are described");
  if (f.h1 === 1) good.push("One clear main heading");
  if (f.viewport) good.push("Set up for phones");
  if (phone && !f.taps) good.push("Buttons are big enough for thumbs");
  if (!f.fake && !f.underl) good.push("Nothing fake-clickable");
  return { issues, good };
}

// WebP is about a third the size of JPEG at the same look, which keeps long pages light.
function webp(buf: Buffer) {
  return sharp(buf).webp({ quality: 72, effort: 3 }).toBuffer();
}
