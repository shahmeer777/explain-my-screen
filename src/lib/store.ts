import { promises as fs } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import { createClient, type Client } from "@libsql/client/web";

// Storage for shared reports and the weekly watch list.
// With TURSO_DATABASE_URL + TURSO_AUTH_TOKEN set it uses Turso (free tier works,
// over HTTPS, so it runs on Vercel and locally). Without them it falls back to
// a local .data folder, so development needs no account.

export type Watch = { token: string; url: string; email: string; last: number; created: string; checked?: string | null };

export function newId(len = 10) {
  const abc = "abcdefghijkmnpqrstuvwxyz23456789";
  return Array.from(randomBytes(len), (b) => abc[b % abc.length]).join("");
}

// ---------- Turso ----------
let db: Client | null = null;
let ready: Promise<void> | null = null;

function turso() {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) return null;
  if (!db) {
    // the web client talks HTTPS; libsql:// means the same host
    db = createClient({ url: url.replace(/^libsql:\/\//, "https://"), authToken: process.env.TURSO_AUTH_TOKEN });
    ready = db
      .batch(
        [
          `CREATE TABLE IF NOT EXISTS reports (
             id TEXT PRIMARY KEY, host TEXT NOT NULL, score INTEGER NOT NULL,
             created TEXT NOT NULL, data BLOB NOT NULL)`,
          `CREATE TABLE IF NOT EXISTS watches (
             token TEXT PRIMARY KEY, url TEXT NOT NULL, email TEXT NOT NULL,
             last INTEGER NOT NULL, created TEXT NOT NULL, checked TEXT)`,
          `CREATE INDEX IF NOT EXISTS watches_email ON watches (email)`,
        ],
        "write",
      )
      .then(() => {});
  }
  return db;
}
async function T() {
  const c = turso()!;
  await ready;
  return c;
}

// ---------- local fallback ----------
const DIR = path.join(process.cwd(), ".data");
async function readLocal(file: string) {
  try {
    return await fs.readFile(path.join(DIR, file), "utf8");
  } catch {
    return null;
  }
}
async function writeLocal(file: string, body: string) {
  const f = path.join(DIR, file);
  await fs.mkdir(path.dirname(f), { recursive: true });
  await fs.writeFile(f, body);
}
const localWatches = async (): Promise<Watch[]> => JSON.parse((await readLocal("watch/all.json")) ?? "[]");
const saveLocalWatches = (w: Watch[]) => writeLocal("watch/all.json", JSON.stringify(w));

// ---------- reports ----------
export async function saveReport(id: string, json: string, meta: { host: string; score: number }) {
  if (turso()) {
    const c = await T();
    await c.execute({
      sql: "INSERT INTO reports (id, host, score, created, data) VALUES (?, ?, ?, ?, ?)",
      args: [id, meta.host, meta.score, new Date().toISOString(), gzipSync(json)],
    });
    return;
  }
  await writeLocal(`reports/${id}.json`, json);
}

export async function getReport(id: string): Promise<string | null> {
  if (!/^[a-z0-9]{10}$/.test(id)) return null;
  if (turso()) {
    const c = await T();
    const r = await c.execute({ sql: "SELECT data FROM reports WHERE id = ?", args: [id] });
    const data = r.rows[0]?.data as ArrayBuffer | undefined;
    return data ? gunzipSync(Buffer.from(data)).toString("utf8") : null;
  }
  return readLocal(`reports/${id}.json`);
}

// ---------- watches ----------
export async function listWatches(): Promise<Watch[]> {
  if (turso()) {
    const c = await T();
    const r = await c.execute("SELECT token, url, email, last, created, checked FROM watches");
    return r.rows.map((x) => ({ token: String(x.token), url: String(x.url), email: String(x.email), last: Number(x.last), created: String(x.created), checked: x.checked ? String(x.checked) : null }));
  }
  return localWatches();
}

export async function watchesFor(email: string): Promise<Watch[]> {
  const e = email.toLowerCase();
  if (turso()) {
    const c = await T();
    const r = await c.execute({ sql: "SELECT token, url FROM watches WHERE email = ?", args: [e] });
    return r.rows.map((x) => ({ token: String(x.token), url: String(x.url), email: e, last: 0, created: "" }));
  }
  return (await localWatches()).filter((w) => w.email === e);
}

export async function addWatch(w: Watch) {
  const row = { ...w, email: w.email.toLowerCase() };
  if (turso()) {
    const c = await T();
    await c.execute({ sql: "INSERT INTO watches (token, url, email, last, created) VALUES (?, ?, ?, ?, ?)", args: [row.token, row.url, row.email, row.last, row.created] });
    return;
  }
  await saveLocalWatches([...(await localWatches()), row]);
}

export async function removeWatch(token: string) {
  if (turso()) {
    const c = await T();
    const r = await c.execute({ sql: "DELETE FROM watches WHERE token = ?", args: [token] });
    return r.rowsAffected > 0;
  }
  const list = await localWatches();
  const left = list.filter((w) => w.token !== token);
  if (left.length !== list.length) await saveLocalWatches(left);
  return left.length !== list.length;
}

export async function updateWatch(token: string, last: number) {
  const checked = new Date().toISOString();
  if (turso()) {
    const c = await T();
    await c.execute({ sql: "UPDATE watches SET last = ?, checked = ? WHERE token = ?", args: [last, checked, token] });
    return;
  }
  await saveLocalWatches((await localWatches()).map((w) => (w.token === token ? { ...w, last, checked } : w)));
}

export const storageName = () => (process.env.TURSO_DATABASE_URL ? "turso" : "local folder");
