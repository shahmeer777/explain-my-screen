"use client";
import Link from "next/link";
import ReportView from "@/components/ReportView";
import type { Report } from "@/lib/types";

export default function Shared({ report, id }: { report: Report; id: string }) {
  const date = new Date(report.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  return (
    <main>
      <nav className="nav wrap">
        <Link href="/" className="word">Explain My Screen</Link>
        <Link href="/" className="btn red">Check your own site</Link>
      </nav>
      <p className="wrap shared-note">A shared report for {report.url}, checked on {date}.</p>
      <ReportView report={report} shareId={id} />
      <footer className="foot">
        <div className="wrap">
          <p className="foot-word">Explain My Screen</p>
          <div className="foot-row">
            <span>Free website check.</span>
            <Link href="/" className="btn red">Mark my site</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
