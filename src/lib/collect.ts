/* eslint-disable @typescript-eslint/no-explicit-any */
// These functions run INSIDE the audited page (page.evaluate). They must be
// self-contained: no imports, no outside variables.

export async function collect({ sizes, maxH, mobile }: { sizes: Record<string, number>; maxH: number; mobile: boolean }) {
  const vh = innerHeight;
  const rectOf = (el: Element | null) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    const y = r.top + scrollY;
    // Kept even below the screenshot; the report marks those as "further down".
    return { x: Math.max(0, r.left + scrollX), y, w: r.width, h: r.height };
  };
  const vis = (el: Element) => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return s.display !== "none" && s.visibility !== "hidden" && Number(s.opacity) > 0.05 && r.width > 1 && r.height > 1;
  };
  const own = (el: Element) =>
    Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
  const tag = (el: Element, t: string) => {
    const h = el as HTMLElement;
    h.dataset.ems = ((h.dataset.ems || "") + " " + t).trim();
  };
  const alpha = (c: string) => {
    const m = c.match(/[\d.]+/g);
    return !m ? 0 : m.length < 4 ? 1 : Number(m[3]);
  };
  const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
  const clip = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1).trim() + "…" : t);
  const nameOf = (el: Element) =>
    (el.getAttribute("aria-label") || (el.textContent || "").trim() || el.getAttribute("title") || el.querySelector("img")?.getAttribute("alt") || "").replace(/\s+/g, " ").trim();

  // axe-core
  const res = await (window as any).axe.run(document, {
    runOnly: ["color-contrast", "image-alt", "link-name", "button-name", "label", "html-has-lang", "document-title"],
    resultTypes: ["violations"],
  });
  const ax: Record<string, { count: number; rect: any; extra: string }> = {};
  for (const v of res.violations) {
    const nodes = v.nodes.map((n: any) => document.querySelector(n.target[0])).filter(Boolean) as Element[];
    if (v.id === "color-contrast") nodes.forEach((n) => tag(n, "contrast"));
    const extra = v.id === "color-contrast" ? String(v.nodes[0]?.any?.[0]?.data?.contrastRatio ?? "") : "";
    ax[v.id] = { count: v.nodes.length, rect: nodes.map(rectOf).find(Boolean) ?? null, extra };
  }

  const all = Array.from(document.querySelectorAll("body *"));

  // tiny text
  let small = 0, smallRect: any = null, smallPx = 99;
  for (const el of all) {
    const t = own(el);
    if (t.length < 12 || !vis(el)) continue;
    const px = parseFloat(getComputedStyle(el).fontSize);
    if (px < 12) {
      small++;
      smallPx = Math.min(smallPx, px);
      smallRect ||= rectOf(el);
      tag(el, "tiny");
    }
  }

  // vague links
  const vague = /^(click here|here|read more|learn more|more|go|this|link|details|click)$/i;
  let vg = 0, vgRect: any = null, vgText = "";
  for (const el of document.querySelectorAll("a,button")) {
    const t = (el.textContent || "").trim();
    if (vague.test(t) && vis(el)) {
      vg++;
      tag(el, "vague");
      if (!vgRect) { vgRect = rectOf(el); vgText = t; }
    }
  }

  // walls of text
  let longP = 0, longRect: any = null, longWords = 0;
  for (const p of document.querySelectorAll("p,li")) {
    const txt = p.textContent || "";
    const w = words(txt);
    const maxS = Math.max(0, ...txt.split(/[.!?]+\s/).map(words));
    if ((w > 90 || maxS > 35) && vis(p)) {
      longP++;
      if (!longRect) { longRect = rectOf(p); longWords = Math.max(w, maxS); }
    }
  }

  // heavy images
  let heavy = 0, heavyRect: any = null, heavyKB = 0;
  for (const img of document.querySelectorAll("img")) {
    const kb = (sizes[img.currentSrc || img.src] || 0) / 1024;
    if (kb > 300) {
      heavy++;
      if (kb > heavyKB) { heavyKB = kb; heavyRect = rectOf(img) ?? heavyRect; }
    }
  }

  // things that look clickable but aren't
  const inControl = (el: Element) => !!el.closest("a,button,label,summary,[role=button],[role=link],[onclick],[tabindex]");
  let fake = 0, fakeRect: any = null, fakeText = "";
  let underl = 0, underlRect: any = null, underlText = "";
  for (const el of all) {
    if (/^(A|BUTTON|INPUT|SELECT|TEXTAREA|LABEL|svg|path|IMG|HTML|BODY)$/.test(el.tagName) || inControl(el) || !vis(el)) continue;
    const t = own(el);
    if (!t) continue;
    const s = getComputedStyle(el);
    if (s.textDecorationLine.includes("underline") && t.length > 2) {
      underl++;
      tag(el, "underline");
      if (!underlRect) { underlRect = rectOf(el); underlText = clip(t, 40); }
      continue;
    }
    const looksButton =
      alpha(s.backgroundColor) > 0.5 && s.backgroundColor !== getComputedStyle(el.parentElement || el).backgroundColor &&
      parseFloat(s.paddingLeft) >= 8 && parseFloat(s.paddingTop) >= 4 &&
      words(t) <= 4 && t.length <= 28 && s.cursor !== "pointer" && el.children.length === 0;
    if (looksButton) {
      fake++;
      if (!fakeRect) { fakeRect = rectOf(el); fakeText = t; }
    }
  }

  // small tap targets (phones only)
  let taps = 0, tapRect: any = null;
  if (mobile) {
    for (const el of document.querySelectorAll("a,button,[role=button],input[type=checkbox],input[type=radio]")) {
      if (!vis(el) || el.closest("p,li,td")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 32 || r.height < 32) {
        taps++;
        tapRect ||= rectOf(el);
      }
    }
  }

  // first screen: what is it, why care, what do I click
  const above = (el: Element) => { const r = el.getBoundingClientRect(); return r.top + scrollY < vh && r.bottom > 0; };
  const fold: { q: string; pass: boolean; answer: string; tip: string; rect: any }[] = [];
  let head: Element | null = Array.from(document.querySelectorAll("h1")).find((h) => vis(h) && above(h)) || null;
  if (!head) {
    let best = 0;
    for (const el of all) {
      if (!own(el) || !vis(el) || !above(el)) continue;
      const px = parseFloat(getComputedStyle(el).fontSize);
      if (px > best) { best = px; head = el; }
    }
  }
  const headText = head ? ((head as HTMLElement).innerText || "").replace(/\s+/g, " ").trim() : "";
  const headPx = head ? parseFloat(getComputedStyle(head).fontSize) : 0;
  fold.push({
    q: "What is it?",
    pass: !!head && words(headText) <= 14 && headPx >= (mobile ? 22 : 28),
    answer: headText ? clip(headText, 90) : "Nothing stands out as a headline.",
    tip: !head ? "Add one big headline that says what you offer." : words(headText) > 14 ? "Your headline is long. Cut it to under 10 words." : headPx < (mobile ? 22 : 28) ? `Your headline is only ${Math.round(headPx)}px. Make it bigger.` : "Clear. Visitors know where they are.",
    rect: rectOf(head),
  });
  const lead = Array.from(document.querySelectorAll("p,h2,[class*=sub],[class*=lead]")).find((p) => {
    if (!vis(p) || !above(p) || p === head || p.closest("nav,header nav,footer")) return false;
    const w = words(p.textContent || "");
    return w >= 6 && w <= 50 && parseFloat(getComputedStyle(p).fontSize) >= 14;
  });
  fold.push({
    q: "Why should I care?",
    pass: !!lead,
    answer: lead ? clip(((lead as HTMLElement).innerText || "").replace(/\s+/g, " ").trim(), 140) : "No sentence explains the benefit on the first screen.",
    tip: lead ? "Good. One sentence backs up the headline." : "Add one sentence under the headline: who it's for and what they get.",
    rect: rectOf(lead || null),
  });
  const pageBg = getComputedStyle(document.body).backgroundColor;
  let cta: Element | null = null, ctaArea = 0;
  for (const el of document.querySelectorAll("a,button,[role=button],input[type=submit]")) {
    if (!vis(el) || !above(el) || el.closest("nav")) continue;
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const filled = alpha(s.backgroundColor) > 0.5 && s.backgroundColor !== pageBg;
    const area = r.width * r.height;
    if (filled && area >= (mobile ? 1200 : 1800) && area > ctaArea && nameOf(el)) { cta = el; ctaArea = area; }
  }
  fold.push({
    q: "What do I click?",
    pass: !!cta,
    answer: cta ? `"${clip(nameOf(cta), 40)}"` : "No clear button on the first screen.",
    tip: cta ? "There's one clear next step." : "Add one filled, high-contrast button above the fold.",
    rect: rectOf(cta),
  });

  // reading order, as a screen reader would go through it
  const reading: { role: string; text: string; rect: any; problem?: string }[] = [];
  for (const el of document.querySelectorAll("h1,h2,h3,h4,h5,h6,p,li,a,button,img,input,select,textarea,[role=button]")) {
    if (reading.length >= 45) break;
    if (!vis(el)) continue;
    const t = el.tagName;
    if ((t === "P" || t === "LI") && el.querySelector("a,button")) continue;
    if (t !== "A" && t !== "BUTTON" && el.closest("a,button")) continue;
    const rect = rectOf(el);
    if (rect && rect.y > maxH) break; // reading view follows the screenshot
    if (!rect) continue;
    if (/^H\d$/.test(t)) reading.push({ role: "heading", text: `Heading level ${t[1]}: ${clip(nameOf(el), 120)}`, rect });
    else if (t === "IMG") {
      const alt = el.getAttribute("alt");
      if (alt === "") continue; // decorative, correctly skipped
      reading.push(alt ? { role: "image", text: `Image: ${clip(alt, 100)}`, rect } : { role: "image", text: "Image", rect, problem: "No description. The reader can't tell what it shows." });
    } else if (t === "A" || t === "BUTTON" || el.getAttribute("role") === "button") {
      const n = nameOf(el);
      const role = t === "A" ? "link" : "button";
      const label = role === "link" ? "Link" : "Button";
      if (!n) reading.push({ role, text: label, rect, problem: "No name. People hear only \"" + label.toLowerCase() + "\"." });
      else reading.push({ role, text: `${label}: ${clip(n, 80)}`, rect, problem: vague.test(n) ? "Vague. It doesn't say where it goes." : undefined });
    } else if (/^(INPUT|SELECT|TEXTAREA)$/.test(t)) {
      if ((el as HTMLInputElement).type === "hidden") continue;
      const lab = (el as HTMLInputElement).labels?.[0]?.textContent?.trim() || el.getAttribute("aria-label") || "";
      reading.push(lab ? { role: "field", text: `Text field: ${clip(lab, 60)}`, rect } : { role: "field", text: "Text field", rect, problem: "No label. People don't know what to type." });
    } else {
      const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (words(txt) < 3) continue;
      reading.push({ role: "text", text: clip(txt, 180), rect });
    }
  }

  return {
    ax, small, smallRect, smallPx, vg, vgRect, vgText, longP, longRect, longWords,
    heavy, heavyRect, heavyKB: Math.round(heavyKB), fake, fakeRect, fakeText, underl, underlRect, underlText, taps, tapRect,
    h1: document.querySelectorAll("h1").length,
    meta: !!document.querySelector('meta[name="description"]')?.getAttribute("content"),
    viewport: !!document.querySelector('meta[name="viewport"]'),
    fold, reading,
    height: Math.min(document.documentElement.scrollHeight, maxH),
    fullHeight: document.documentElement.scrollHeight,
  };
}

// Changes the page the way the fixes would, for the "after" screenshot.
export function applyFixes() {
  const out: string[] = [];
  const lum = (c: string) => {
    const m = c.match(/[\d.]+/g);
    if (!m) return 1;
    return (0.299 * +m[0] + 0.587 * +m[1] + 0.114 * +m[2]) / 255;
  };
  const bgOf = (el: Element | null) => {
    for (let e = el; e; e = e.parentElement) {
      const c = getComputedStyle(e).backgroundColor;
      const m = c.match(/[\d.]+/g);
      if (m && (m.length < 4 || +m[3] > 0.5)) return c;
    }
    return "rgb(255,255,255)";
  };
  const each = (t: string, f: (el: HTMLElement) => void) => {
    const els = document.querySelectorAll<HTMLElement>(`[data-ems~="${t}"]`);
    els.forEach(f);
    return els.length;
  };
  let n = each("contrast", (el) => el.style.setProperty("color", lum(bgOf(el)) > 0.5 ? "#111" : "#fff", "important"));
  if (n) out.push(`Darkened or lightened ${n} hard-to-see text${n > 1 ? "s" : ""}`);
  n = each("tiny", (el) => { el.style.setProperty("font-size", "14px", "important"); el.style.setProperty("line-height", "1.4", "important"); });
  if (n) out.push(`Raised ${n} tiny text${n > 1 ? "s" : ""} to 14px`);
  n = each("vague", (el) => {
    const href = el.getAttribute("href") || "";
    const seg = href.split(/[?#]/)[0].split("/").filter(Boolean).pop() || "";
    const name = seg.replace(/\.\w+$/, "").replace(/[-_]+/g, " ").trim();
    el.textContent = name && !/^\d+$/.test(name) && name.length < 30 ? `See ${name}` : "See the details";
  });
  if (n) out.push(`Renamed ${n} vague link${n > 1 ? "s" : ""} to say where they go`);
  n = each("underline", (el) => el.style.setProperty("text-decoration", "none", "important"));
  if (n) out.push(`Removed underline from ${n} piece${n > 1 ? "s" : ""} of text that aren't links`);
  return out;
}
