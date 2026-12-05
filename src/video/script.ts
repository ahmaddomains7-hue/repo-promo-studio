import type { CaptionChunk, RepoMetadata, RepoVideoPlan, TimedChunk } from "./types.ts";

export type { CaptionChunk, TimedChunk };

export const DEFAULT_SCRIPT_CHUNKS: CaptionChunk[] = [
  {
    id: "c01",
    text: "This open source",
    keywords: [],
    beat: "hook",
    defaultSpeechSec: 0.92,
    pauseAfterSec: 0.36,
    showCaption: true,
  },
  {
    id: "c02",
    text: "project gives any",
    keywords: [],
    beat: "hook",
    defaultSpeechSec: 0.92,
    pauseAfterSec: 0.36,
    showCaption: true,
  },
  {
    id: "c03",
    text: "website a contact",
    keywords: ["website", "contact"],
    beat: "hook",
    defaultSpeechSec: 0.98,
    pauseAfterSec: 0.38,
    showCaption: true,
  },
  {
    id: "c04",
    text: "form backend.",
    keywords: ["backend."],
    beat: "hook",
    defaultSpeechSec: 0.85,
    pauseAfterSec: 0.44,
    showCaption: true,
  },
  {
    id: "c05",
    text: "It's called SendCMS.",
    keywords: ["SendCMS."],
    beat: "name",
    defaultSpeechSec: 1.08,
    pauseAfterSec: 0.45,
    showCaption: true,
  },
  {
    id: "c06",
    text: "SendCMS works with",
    keywords: ["SendCMS"],
    beat: "name",
    defaultSpeechSec: 1.05,
    pauseAfterSec: 0.38,
    showCaption: true,
  },
  {
    id: "c07",
    text: "Astro, Hugo,",
    keywords: ["Astro,", "Hugo,"],
    beat: "platforms",
    defaultSpeechSec: 0.95,
    pauseAfterSec: 0.38,
    showCaption: true,
  },
  {
    id: "c08",
    text: "Next.js, WordPress,",
    keywords: ["Next.js,", "WordPress,"],
    beat: "platforms",
    defaultSpeechSec: 1.08,
    pauseAfterSec: 0.38,
    showCaption: true,
  },
  {
    id: "c09",
    text: "and plain HTML",
    keywords: ["HTML"],
    beat: "platforms",
    defaultSpeechSec: 0.96,
    pauseAfterSec: 0.38,
    showCaption: true,
  },
  {
    id: "c10",
    text: "with one script.",
    keywords: ["one", "script."],
    beat: "platforms",
    defaultSpeechSec: 0.92,
    pauseAfterSec: 0.44,
    showCaption: true,
  },
  {
    id: "c11",
    text: "No server code,",
    keywords: ["server"],
    beat: "differentiator",
    defaultSpeechSec: 0.96,
    pauseAfterSec: 0.38,
    showCaption: true,
  },
  {
    id: "c12",
    text: "no API keys.",
    keywords: ["API", "keys."],
    beat: "differentiator",
    defaultSpeechSec: 0.98,
    pauseAfterSec: 0.45,
    showCaption: true,
  },
  {
    id: "c13",
    text: "Built on Next.js,",
    keywords: ["Next.js,"],
    beat: "tech-setup",
    defaultSpeechSec: 1.02,
    pauseAfterSec: 0.38,
    showCaption: true,
  },
  {
    id: "c14",
    text: "PostgreSQL, Prisma,",
    keywords: ["PostgreSQL,", "Prisma,"],
    beat: "tech-setup",
    defaultSpeechSec: 1.15,
    pauseAfterSec: 0.38,
    showCaption: true,
  },
  {
    id: "c15",
    text: "and Better Auth.",
    keywords: ["Better", "Auth."],
    beat: "tech-setup",
    defaultSpeechSec: 0.96,
    pauseAfterSec: 0.44,
    showCaption: true,
  },
  {
    id: "c16",
    text: "Includes spam filtering,",
    keywords: ["spam", "filtering,"],
    beat: "features",
    defaultSpeechSec: 1.12,
    pauseAfterSec: 0.38,
    showCaption: true,
  },
  {
    id: "c17",
    text: "Resend email retries,",
    keywords: ["Resend"],
    beat: "features",
    defaultSpeechSec: 1.12,
    pauseAfterSec: 0.38,
    showCaption: true,
  },
  {
    id: "c18",
    text: "and domain verification.",
    keywords: ["domain", "verification."],
    beat: "features",
    defaultSpeechSec: 1.14,
    pauseAfterSec: 0.45,
    showCaption: true,
  },
  {
    id: "c19",
    text: "MIT licensed with",
    keywords: ["MIT"],
    beat: "proof",
    defaultSpeechSec: 1.0,
    pauseAfterSec: 0.36,
    showCaption: true,
  },
  {
    id: "c20",
    text: "seven GitHub stars.",
    keywords: ["seven", "GitHub"],
    beat: "proof",
    defaultSpeechSec: 1.08,
    pauseAfterSec: 0.45,
    showCaption: true,
  },
  {
    id: "c21",
    text: "Free and open",
    keywords: [],
    beat: "cta",
    defaultSpeechSec: 0.88,
    pauseAfterSec: 0.34,
    showCaption: true,
  },
  {
    id: "c22",
    text: "source on GitHub.",
    keywords: ["GitHub."],
    beat: "cta",
    defaultSpeechSec: 0.96,
    pauseAfterSec: 0.42,
    showCaption: true,
  },
  {
    id: "c23",
    text: "Link in description.",
    keywords: [],
    beat: "end-card",
    defaultSpeechSec: 1.08,
    pauseAfterSec: 0.45,
    showCaption: false,
  },
];

export const DEFAULT_SENDCMS_VIDEO_PLAN: RepoVideoPlan = {
  displayTitle: "SendCMS — a contact-form backend for any website",
  tagline:
    "A centralized contact-form backend for static and modern websites — Astro, Hugo, Next.js, WordPress, or plain HTML. Register your domain, create a form, paste one script tag, and every submission lands in a dashboard inbox with spam filtering and email notifications. No server code on your site, no API keys.",
  badges: [
    { label: "version", value: "0.0.1", color: "#007EC6" },
    { label: "license", value: "MIT", color: "#44CC11" },
  ],
  featuresTitle: "Key Features",
  features: [
    ["Domain Verification", "DNS TXT record, HTML meta tag, or verification file"],
    ["Form Builder", "Configurable fields, validation & ready-made embed snippets"],
    ["Submission API", "Origin allowlist, honeypot, Turnstile, rate limits & idempotency"],
    ["Vanilla-TS SDK", "7 KB esbuild script tag + automatic no-JS form fallback"],
    ["Dashboard Inbox", "Full-text search, status filters & bulk triage actions"],
    ["Email Retries", "Outbox queue with Resend delivery & SMTP fallback"],
    ["Admin Auth", "Better Auth 1.7 OAuth (Google, GitHub, Facebook) + email"],
  ],
  codeSnippetTitle: "Embed on your site",
  codeLines: [
    '<script src="https://sendcms.bond/forms/v1.js"',
    '  data-user-id="YOUR_USER_ID" data-form-id="YOUR_FORM_ID"></script>',
    "<form data-cms-form>",
    '  <input name="name" placeholder="Your name" required />',
    '  <input name="email" type="email" placeholder="you@example.com" required />',
    '  <textarea name="message" placeholder="Your message" required></textarea>',
    '  <button type="submit">Send</button>',
    "</form>",
  ],
  platformsTitle: "Supported Platforms & Guides",
  platformsHeaders: ["Platform", "Target", "Guide / Mode", "Benefit"],
  platformsRows: [
    ["Astro", "Static & SSR sites", "docs/embed-astro.md", "No server code"],
    ["Hugo", "Static site generator", "docs/embed-hugo.md", "No-JS fallback"],
    ["Next.js", "App & Pages Router", "docs/embed-nextjs.md", "7 KB SDK"],
    ["WordPress", "Drop-in HTML + script", "Origin allowlist", "No API keys"],
    ["Plain HTML", "Any static host", "docs/embed-html.md", "One script tag"],
  ],
  techStackTitle: "Tech stack",
  techStackRows: [
    ["Framework", "Next.js 16 App Router"],
    ["Database", "PostgreSQL (Prisma)"],
    ["ORM", "Prisma 7"],
    ["Admin auth", "Better Auth 1.7 (Google / GitHub / Facebook OAuth + email)"],
    ["Email", "Resend (or SMTP fallback)"],
    ["UI", "shadcn/ui + Tailwind v4"],
    ["Validation", "Zod"],
    ["SDK", "Vanilla TS → esbuild (7 KB)"],
    ["Tests", "Vitest"],
  ],
  setupTitle: "Quick start & Technical setup",
  setupCodeLines: [
    "# 1. Install",
    "pnpm install",
    "# 2. Configure .env (PostgreSQL, Better Auth, Resend)",
    "cp .env.example .env",
    "# 3. Database generate & migrate",
    "pnpm db:generate && pnpm db:migrate",
    "# 4. Build 7 KB SDK bundle + start dev server",
    "pnpm dev",
  ],
  envTitle: "Environment variables & Deployment",
  envRows: [
    ["DATABASE_URL", "PostgreSQL connection string (?sslmode=verify-full)"],
    ["BETTER_AUTH_SECRET", "Better Auth 32-byte secret (no fallback)"],
    ["BETTER_AUTH_URL", "Public app URL for OAuth callbacks"],
    ["RESEND_API_KEY", "Resend API key for email notifications & retries"],
    ["CRON_SECRET", "Bearer token for email-outbox cron"],
    ["Deploy Targets", "Vercel · Cloudflare Workers (wrangler.jsonc)"],
  ],
  watermarkText: "sendcms.bond",
  starLabel: "7 stars",
  chunks: DEFAULT_SCRIPT_CHUNKS,
};

export function formatStarLabel(stars: number): string {
  if (stars >= 1000) {
    return `${Math.floor(stars / 1000)}k stars`;
  }
  return `${stars} ${stars === 1 ? "star" : "stars"}`;
}

export function formatWatermarkHost(repo: RepoMetadata): string {
  const raw = (repo.homepage || "").trim();
  if (raw) {
    try {
      const url = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
      return url.hostname.replace(/^www\./, "") || `github.com/${repo.fullName}`;
    } catch {
      const cleaned = raw.replace(/^https?:\/\//, "").replace(/\/+$/, "");
      if (cleaned) return cleaned;
    }
  }
  return `github.com/${repo.fullName}`;
}

export interface TimelinePlan {
  chunks: TimedChunk[];
  endCardStartSec: number;
  totalDurationSec: number;
}

export function buildTimelinePlan(
  chunks: CaptionChunk[],
  durationsById?: Record<string, { durationSec: number; wavBase64: string }>,
): TimelinePlan {
  let cursor = 0.25;
  const timed: TimedChunk[] = [];

  for (const chunk of chunks) {
    const generated = durationsById?.[chunk.id];
    const speechSec = generated ? generated.durationSec : chunk.defaultSpeechSec;
    const startSec = cursor;
    const speechEndSec = startSec + speechSec;
    const endSec = speechEndSec + chunk.pauseAfterSec;

    timed.push({
      ...chunk,
      startSec,
      speechEndSec,
      endSec,
      wavBase64: generated?.wavBase64,
    });
    cursor = endSec;
  }

  const endCardChunk = timed.find((c) => c.beat === "end-card");
  const endCardStartSec = endCardChunk
    ? Math.max(0.5, endCardChunk.startSec - 0.12)
    : Math.max(0.5, cursor - 1.5);
  const totalDurationSec = Math.max(cursor + 0.15, endCardStartSec + 1.45);

  return {
    chunks: timed,
    endCardStartSec,
    totalDurationSec,
  };
}
