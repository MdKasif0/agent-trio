import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import PremiumCursor from "@/components/PremiumCursor";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

const DEFAULT_SITE_URL = "https://agent-trio-42869542682.asia-south1.run.app";

function resolveSiteUrl(): URL {
  const candidate = process.env.NEXT_PUBLIC_SITE_URL || process.env.URL;
  if (candidate) {
    try {
      return new URL(candidate);
    } catch {
      /* fall back to primary deployment URL */
    }
  }
  return new URL(DEFAULT_SITE_URL);
}

const TITLE = "Agent Trio — AI Event Planner";
const DESCRIPTION =
  "Three AI agents — Mastermind, Workhorse and Devil's Advocate — plan your event's schedule, budget and checklist, then check each other's work.";

export const metadata: Metadata = {
  metadataBase: resolveSiteUrl(),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "Agent Trio",
    title: TITLE,
    description: DESCRIPTION,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f5f0" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0d0b" },
  ],
};

// Runs before paint so the theme never flashes. Light by default; a saved choice wins.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("agent-trio:theme");if(t!=="light"&&t!=="dark"){t="light"}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="light"}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="relative flex min-h-full flex-col bg-canvas text-ink">
        <a href="#main" className="skip-link">
          Skip to main content
        </a>
        <div className="paper-grain" aria-hidden="true" />
        <div className="relative z-[1] flex min-h-full flex-1 flex-col">{children}</div>
        <PremiumCursor />
      </body>
    </html>
  );
}
