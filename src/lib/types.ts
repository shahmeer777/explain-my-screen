export type Rect = { x: number; y: number; w: number; h: number };
export type Device = "desktop" | "mobile";
export type Kind = "contrast" | "alt" | "name" | "text" | "words" | "image" | "speed" | "basics" | "rage" | "tap";

export type Issue = {
  id: string;
  kind: Kind;
  title: string;
  note: string;
  fix: string;
  points: number;
  count: number;
  rect: Rect | null;
  fixed?: boolean; // shown changed in the "after" screenshot
  below?: boolean; // the first one found is below the end of the screenshot
};

export type ReadItem = {
  role: "heading" | "link" | "button" | "image" | "text" | "field";
  text: string;
  rect: Rect;
  problem?: string;
};

export type FoldCheck = { q: string; pass: boolean; answer: string; tip: string; rect: Rect | null };

export type View = {
  device: Device;
  width: number;
  height: number; // screenshot height
  fullHeight: number; // whole page height
  shot: string;
  fixedShot: string | null;
  fixedHeight: number;
  fixes: string[];
  score: number;
  issues: Issue[];
  good: string[];
  stats: { loadMs: number; bytes: number; requests: number; est3g: number };
  fold: { height: number; checks: FoldCheck[] };
  reading: ReadItem[];
};

export type Report = {
  url: string;
  host: string;
  date: string;
  score: number; // average of both views
  desktop: View;
  mobile: View;
};
