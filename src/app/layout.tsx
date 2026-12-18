import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import SmoothScroll from "@/components/SmoothScroll";

const inter = Inter({ variable: "--f-text", subsets: ["latin"] });
const grotesk = Space_Grotesk({ variable: "--f-display", subsets: ["latin"], weight: ["500", "700"] });

export const metadata: Metadata = {
  title: "Explain My Screen: watch your website get marked",
  description: "Paste a link. We open your page, mark every problem on it in red, and hand you a fix list worth points. Free.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${grotesk.variable}`}>
      <body>
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  );
}
