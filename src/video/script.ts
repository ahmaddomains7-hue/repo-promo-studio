export interface CaptionChunk {
  id: string;
  text: string;
  keywords: string[];
  beat:
    | "hook"
    | "name"
    | "platforms"
    | "differentiator"
    | "tech-setup"
    | "features"
    | "proof"
    | "cta"
    | "end-card";
  /** Default duration in seconds before real Gemini TTS clip lengths replace it */
  defaultSpeechSec: number;
  /** Silence gap after this chunk (skill specifies ~0.4-0.5s) */
  pauseAfterSec: number;
  /** Whether to draw floating caption text (hidden on black end card like reference) */
  showCaption: boolean;
}

export interface TimedChunk extends CaptionChunk {
  startSec: number;
  endSec: number;
  speechEndSec: number;
  wavBase64?: string;
}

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
  const endCardStartSec = endCardChunk ? endCardChunk.startSec - 0.12 : Math.max(0, cursor - 1.5);
  const totalDurationSec = Math.max(cursor + 0.15, endCardStartSec + 1.45);

  return {
    chunks: timed,
    endCardStartSec,
    totalDurationSec,
  };
}
