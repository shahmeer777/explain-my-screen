import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getReport } from "@/lib/store";
import type { Report } from "@/lib/types";
import Shared from "./Shared";

async function load(id: string): Promise<Report | null> {
  if (!/^[a-z0-9]{10}$/.test(id)) return null;
  const raw = await getReport(id);
  return raw ? JSON.parse(raw) : null;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const r = await load((await params).id);
  return r
    ? { title: `${r.host} scores ${r.score}/100 · Explain My Screen`, description: `See every problem on ${r.host} pinned on the real page, and how it looks fixed.` }
    : { title: "Report not found · Explain My Screen" };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const report = await load(id);
  if (!report) notFound();
  return <Shared report={report} id={id} />;
}
