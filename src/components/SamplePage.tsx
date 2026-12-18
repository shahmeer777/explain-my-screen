import type { Issue, Rect } from "@/lib/types";

// Made-up small-business sites with real photos (see public/samples/credits.json)
// and real, common mistakes. Every box is placed by hand on a 1280px page,
// so the pins land exactly on the problem.
export const SAMPLE_H = 1240;

type Box = Rect;
type Site = {
  host: string;
  name: string;
  nav: string[];
  headline: string;
  lead: string;
  cta: string;
  vague: string;
  about: string;
  foot: string[];
  photo: string;
  alt: string;
  layout: "right" | "left" | "cover";
  font: string;
  bg: string;
  ink: string;
  mute: string;
  ctaBg: string;
  ctaInk: string;
  boxes: Boxes;
  issues: (Omit<Issue, "id" | "rect" | "count"> & { at: keyof Boxes | null })[];
};
type Boxes = { photo: Box; head: Box; lead: Box; cta: Box; vague: Box; about: Box; foot: Box };

const split = (photoLeft: boolean) => ({
  photo: { x: photoLeft ? 64 : 720, y: 110, w: 496, h: 560 },
  head: { x: photoLeft ? 640 : 64, y: 150, w: 580, h: 200 },
  lead: { x: photoLeft ? 640 : 64, y: 380, w: 540, h: 70 },
  cta: { x: photoLeft ? 640 : 64, y: 498, w: 180, h: 56 },
  vague: { x: photoLeft ? 840 : 264, y: 498, w: 124, h: 56 },
  about: { x: 64, y: 780, w: 1152, h: 190 },
  foot: { x: 64, y: 1120, w: 700, h: 60 },
});
const cover = {
  photo: { x: 0, y: 90, w: 1280, h: 560 },
  head: { x: 64, y: 400, w: 760, h: 200 },
  lead: { x: 64, y: 690, w: 600, h: 70 },
  cta: { x: 64, y: 790, w: 180, h: 56 },
  vague: { x: 264, y: 790, w: 124, h: 56 },
  about: { x: 64, y: 900, w: 1152, h: 160 },
  foot: { x: 64, y: 1120, w: 700, h: 60 },
};

export const SITES: Site[] = [
  {
    host: "crumbandco.example", name: "Crumb & Co.", nav: ["Breads", "Cakes", "Visit"],
    headline: "Bread worth waking up for", lead: "Sourdough, rye and seeded loaves baked overnight on Mill Street. Order by 9 pm, pick up warm.",
    cta: "Order now", vague: "Click here",
    about: "Crumb & Co. was founded on the simple belief that bread, when it is made slowly and with patience and with flour that has been carefully selected from mills that share our values about quality and sustainability and the importance of supporting local farmers whenever it is possible to do so, becomes something more than food. Our bakers start every night at eleven and shape each loaf by hand.",
    foot: ["14 Mill Street, open Tuesday to Sunday, 7 am to 2 pm", "Call 0161 555 0142 to order a cake"],
    photo: "/samples/bakery.jpg", alt: "A scored sourdough loaf on baking paper",
    layout: "right", font: "Georgia, serif", bg: "#fbf8f3", ink: "#3b2f25", mute: "#a99c8f", ctaBg: "#d9d4cc", ctaInk: "#bcb5ab",
    boxes: split(false),
    issues: [
      { at: "photo", kind: "image", points: 12, title: "Images are too heavy", note: "The loaf photo weighs 1.9 MB. On mobile data that's about 4 seconds before it shows.", fix: "Save it as WebP at 1000px wide. It drops to around 140 KB." },
      { at: "cta", kind: "contrast", points: 9, title: "Text is hard to see", note: "Grey on grey. The order button's contrast is 1.6:1, and it should be at least 4.5:1. It's the most important button on the page.", fix: "Dark text on a strong colour. Ink on white passes easily." },
      { at: "vague", kind: "words", points: 5, title: "Links don't say where they go", note: '"Click here" doesn\'t tell anyone what happens next. Screen readers read it out alone.', fix: 'Say the action, for example "See this week\'s breads".' },
      { at: "about", kind: "words", points: 4, title: "Walls of text", note: "One paragraph of 84 words with a 63 word sentence. People skim, so most of it goes unread.", fix: "Split it into three short lines. Lead with opening hours." },
      { at: "foot", kind: "text", points: 4, title: "Some text is tiny", note: "The address and phone number are 10px, and those are the details people need most.", fix: "Use 16px. Make the phone number a tap-to-call link." },
      { at: null, kind: "speed", points: 8, title: "The page is slow to load", note: "It took 5.2 s to load (6.8 MB, 94 files). Many visitors leave after 3 s.", fix: "Compress images, remove the two unused slider scripts, and turn on caching." },
    ],
  },
  {
    host: "petalandstem.example", name: "Petal & Stem", nav: ["Bouquets", "Weddings", "Same-day"],
    headline: "Flowers that arrive today", lead: "Hand-tied bouquets delivered across the city before 6 pm. Order by noon.",
    cta: "Shop bouquets", vague: "Read more",
    about: "Every bouquet is made by our florists from flowers that come in from the market at five each morning, and we choose what goes in each one based on what is freshest that day, which means that no two bouquets are ever exactly the same.",
    foot: ["Studio 3, Canal Yard. Delivery 9 am to 6 pm", "Questions? hello@petalandstem.example"],
    photo: "/samples/florist.webp", alt: "Bouquets in vases on a florist's counter",
    layout: "cover", font: "'Trebuchet MS', sans-serif", bg: "#ffffff", ink: "#1f2a24", mute: "#b5bcb7", ctaBg: "#2f6b4f", ctaInk: "#ffffff",
    boxes: cover,
    issues: [
      { at: "head", kind: "contrast", points: 10, title: "Text is hard to see", note: "White headline straight on a bright photo. Over the flowers the contrast drops to 1.3:1, so the main message disappears.", fix: "Put the headline on a solid panel, or darken the photo behind it." },
      { at: "photo", kind: "alt", points: 5, title: "Images have no description", note: "The big photo has no alt text. Screen readers say nothing, and Google can't tell it shows flowers.", fix: 'Add alt text such as "Bouquets on our shop counter".' },
      { at: "vague", kind: "words", points: 5, title: "Links don't say where they go", note: '"Read more" appears 6 times on the page. Out of context, nobody knows which one opens what.', fix: 'Name it: "Read about same-day delivery".' },
      { at: "foot", kind: "text", points: 4, title: "Some text is tiny", note: "Delivery hours and the email are 10px and light grey.", fix: "Use at least 14px and full ink colour." },
      { at: null, kind: "basics", points: 3, title: "No search description", note: "There's no meta description, so Google makes one up from random text on the page.", fix: "Write a 150 character summary in a meta description tag." },
    ],
  },
  {
    host: "kilnlane.example", name: "Kiln Lane", nav: ["Classes", "Shop", "Studio"],
    headline: "Learn the wheel in one evening", lead: "Small classes of six. Clay, glazes and firing included. Take your pot home in two weeks.",
    cta: "Book a class", vague: "More",
    about: "Kiln Lane is a working studio where we have been teaching people to throw pots since 2014 and over that time we have found that almost anyone can make a pot they are proud of in a single evening if they are shown the basics properly and given the time to practise with someone patient beside them.",
    foot: ["Unit 7, Kiln Lane. Classes Thu–Sun, 6 pm", "Gift vouchers sold in the studio"],
    photo: "/samples/pottery.webp", alt: "Hands shaping a clay pot on a spinning wheel",
    layout: "left", font: "Palatino, 'Book Antiqua', serif", bg: "#2b211c", ink: "#efe6dc", mute: "#6d5f55", ctaBg: "#c9693c", ctaInk: "#2b211c",
    boxes: split(true),
    issues: [
      { at: "photo", kind: "image", points: 9, title: "Images are too heavy", note: "The class photo weighs 1.2 MB and is shown at half that size.", fix: "Resize it to the size it's shown at and save as WebP." },
      { at: "cta", kind: "rage", points: 7, title: "Looks like a button, isn't one", note: '"Book a class" is styled like a button but nothing happens when you click it. This is where rage clicks start.', fix: "Make it a real link to the booking page." },
      { at: "vague", kind: "words", points: 4, title: "Links don't say where they go", note: '"More" on its own could mean anything.', fix: 'Say "See class dates".' },
      { at: "about", kind: "words", points: 4, title: "Walls of text", note: "One 64 word sentence. Visitors skim past it.", fix: "Break it into two or three short sentences." },
      { at: "foot", kind: "contrast", points: 6, title: "Text is hard to see", note: "Brown on dark brown. Class times have a contrast of 2.1:1.", fix: "Use the light cream colour for all text." },
    ],
  },
  {
    host: "haleinteriors.example", name: "Hale Interiors", nav: ["Projects", "Services", "Contact"],
    headline: "Calm rooms in six weeks", lead: "We design and furnish living rooms for busy people. One visit, one plan, one fixed price.",
    cta: "Get a quote", vague: "Learn more",
    about: "Our process starts with a visit to your home where we listen to how you live and what you need from the room and then we come back with a full plan including furniture, lighting and colours, all at a fixed price, so you know exactly what you will pay before any work begins.",
    foot: ["Hale Interiors Ltd, 22 Market Row", "Mon–Fri 9–5 · Follow us"],
    photo: "/samples/interior.webp", alt: "A bright living room with a grey sofa and patterned chair",
    layout: "right", font: "Helvetica, Arial, sans-serif", bg: "#f4f4f2", ink: "#141414", mute: "#b9b9b5", ctaBg: "#141414", ctaInk: "#f4f4f2",
    boxes: split(false),
    issues: [
      { at: "vague", kind: "words", points: 5, title: "Links don't say where they go", note: '"Learn more" sits next to the main button and pulls attention without saying what it opens.', fix: 'Use "See our projects" or remove it.' },
      { at: "cta", kind: "tap", points: 5, title: "Buttons too small for thumbs", note: "On phones this button shrinks to 28px tall. Thumbs miss it.", fix: "Make every tap target at least 44 by 44 pixels." },
      { at: "about", kind: "words", points: 4, title: "Walls of text", note: "One 62 word sentence explains the whole process. Nobody reads it.", fix: "Show the process as three short steps." },
      { at: "foot", kind: "text", points: 4, title: "Some text is tiny", note: "Opening hours and address are 10px.", fix: "Use 14px or more." },
      { at: null, kind: "speed", points: 7, title: "The page is slow to load", note: "It took 4.6 s (5.1 MB, 71 files), mostly from an unused video library.", fix: "Remove the unused script and lazy-load images below the fold." },
    ],
  },
];

export function sampleIssues(site: Site): Issue[] {
  return site.issues.map((i, n) => ({ ...i, id: String(n + 1), count: 1, rect: i.at ? site.boxes[i.at] : null }));
}

export default function SamplePage({ site }: { site: Site }) {
  const b = site.boxes;
  const pos = (r: Box) => ({ left: r.x, top: r.y, width: r.w });
  const cover = site.layout === "cover";
  return (
    <div className="sample" style={{ background: site.bg, color: site.ink, fontFamily: site.font }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="s-photo" src={site.photo} alt={site.alt} style={{ ...pos(b.photo), height: b.photo.h }} />
      <div className="s-nav" style={{ left: 64, top: 36, color: site.ink }}>
        <b>{site.name}</b>
        {site.nav.map((n) => <span key={n}>{n}</span>)}
      </div>
      <h4 style={{ ...pos(b.head), color: cover ? "#fff" : site.ink, fontSize: cover ? 92 : 80 }}>{site.headline}</h4>
      <p className="s-lead" style={pos(b.lead)}>{site.lead}</p>
      <span className="s-btn" style={{ ...pos(b.cta), height: b.cta.h, background: site.ctaBg, color: site.ctaInk }}>{site.cta}</span>
      <span className="s-link" style={{ ...pos(b.vague), height: b.vague.h, color: site.ink }}>{site.vague}</span>
      {!cover && <h5 style={{ left: 64, top: 720 }}>About us</h5>}
      <p className="s-wall" style={{ ...pos(b.about), color: site.ink, opacity: 0.75 }}>{site.about}</p>
      <div className="s-foot" style={{ ...pos(b.foot), color: site.mute }}>
        {site.foot.map((f) => <span key={f}>{f}</span>)}
      </div>
    </div>
  );
}
