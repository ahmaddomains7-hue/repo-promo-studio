import "dotenv/config";
import express from "express";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { GoogleGenAI, Type } from "@google/genai";
import type { CaptionChunk, RepoMetadata, RepoVideoPlan } from "./src/video/types.ts";

const PORT = 3000;
const app = express();
app.use(express.json({ limit: "60mb" }));

// Standard Gemini client for repo analysis & script generation
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Dedicated Gemini TTS client (requires v1beta for speechMetadata / speechConfig)
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const VERIFIED_SENDCMS_SNAPSHOT: RepoMetadata = {
  owner: "DashingMZA",
  name: "sendcms",
  fullName: "DashingMZA/sendcms",
  description:
    "SendCMS — contact-form backend for any website. Register domains, build forms, embed one script tag; submissions land in an inbox with spam filtering, email notifications, AI features, MCP, and a full admin control plane.",
  homepage: "https://sendcms.bond",
  stars: 7,
  forks: 0,
  watchers: 1,
  license: "MIT",
  topics: [
    "nextjs",
    "prisma",
    "better-auth",
    "contact-form",
    "form-backend",
    "typescript",
    "postgresql",
    "tailwindcss",
  ],
  languages: {
    TypeScript: 617377,
    CSS: 10023,
    HTML: 1956,
    JavaScript: 1466,
  },
  contents: [
    { name: ".github", type: "dir" },
    { name: "app", type: "dir" },
    { name: "components", type: "dir" },
    { name: "config", type: "dir" },
    { name: "content", type: "dir" },
    { name: "docs", type: "dir" },
    { name: "hooks", type: "dir" },
    { name: "lib", type: "dir" },
    { name: "prisma", type: "dir" },
    { name: "public", type: "dir" },
    { name: "scripts", type: "dir" },
    { name: "sdk", type: "dir" },
    { name: "tests", type: "dir" },
    { name: "LICENSE", type: "file" },
    { name: "README.md", type: "file" },
    { name: "package.json", type: "file" },
    { name: "prisma.config.ts", type: "file" },
    { name: "wrangler.jsonc", type: "file" },
  ],
  latestCommit: {
    sha: "bf4b5b6",
    message: "Update FUNDING.yml",
    date: "2026-11-19T17:09:38Z",
  },
  readme: "",
  checkedAt: new Date().toISOString().slice(0, 10),
  source: "snapshot",
};

const repoCache = new Map<string, { data: RepoMetadata; fetchedAt: number }>();

function parseGitHubTarget(input: string): { owner: string; repo: string } | null {
  const trimmed = input.trim().replace(/\.git$/i, "").replace(/\/+$/, "");
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/i);
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2] };
  }

  const slugMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (slugMatch) {
    return { owner: slugMatch[1], repo: slugMatch[2] };
  }

  return null;
}

async function fetchImageAsDataUrl(url: string): Promise<string | undefined> {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return undefined;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "sendcms-promo-studio" },
    });
    clearTimeout(timer);

    if (!res.ok) return undefined;
    const contentType = res.headers.get("content-type") || "image/png";
    if (!contentType.startsWith("image/")) return undefined;

    const arr = await res.arrayBuffer();
    if (arr.byteLength === 0 || arr.byteLength > 2 * 1024 * 1024) return undefined;
    return `data:${contentType.split(";")[0]};base64,${Buffer.from(arr).toString("base64")}`;
  } catch {
    return undefined;
  }
}

function extractReadmeLogoCandidate(
  readme: string,
  owner: string,
  repo: string,
  branch: string,
): string | null {
  const urls: string[] = [];
  const htmlImgs = readme.matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi);
  for (const m of htmlImgs) urls.push(m[1]);
  const mdImgs = readme.matchAll(/!\[[^\]]*\]\(([^)\s]+)[^)]*\)/g);
  for (const m of mdImgs) urls.push(m[1]);

  for (const raw of urls) {
    const lower = raw.toLowerCase();
    // Skip shields/badges/star-history/sponsor icons
    if (
      lower.includes("shields.io") ||
      lower.includes("badge") ||
      lower.includes("star-history") ||
      lower.includes("trendshift") ||
      lower.includes("codecov") ||
      lower.includes("github.com/sponsors")
    ) {
      continue;
    }
    if (raw.startsWith("http://") || raw.startsWith("https://")) {
      return raw;
    }
    if (!raw.startsWith("data:")) {
      const cleanRel = raw.replace(/^\.?\//, "");
      return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${cleanRel}`;
    }
  }
  return null;
}

function formatWatermarkHostServer(homepage: string, fullName: string): string {
  const raw = (homepage || "").trim();
  if (raw) {
    try {
      const url = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
      return url.hostname.replace(/^www\./, "") || `github.com/${fullName}`;
    } catch {
      const cleaned = raw.replace(/^https?:\/\//, "").replace(/\/+$/, "");
      if (cleaned) return cleaned;
    }
  }
  return `github.com/${fullName}`;
}

function formatStarLabelServer(stars: number): string {
  if (stars >= 1000) {
    return `${Math.floor(stars / 1000)}k stars`;
  }
  return `${stars} ${stars === 1 ? "star" : "stars"}`;
}

async function fetchGitHubRepo(owner: string, repo: string): Promise<RepoMetadata> {
  const key = `${owner.toLowerCase()}/${repo.toLowerCase()}`;
  const cached = repoCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < 5 * 60 * 1000) {
    return cached.data;
  }

  const headers: Record<string, string> = {
    "User-Agent": "sendcms-promo-studio",
    Accept: "application/vnd.github+json",
  };

  try {
    const [repoRes, contentsRes, langsRes, commitsRes, readmeRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers }),
      fetch(`https://api.github.com/repos/${owner}/${repo}/contents`, { headers }),
      fetch(`https://api.github.com/repos/${owner}/${repo}/languages`, { headers }),
      fetch(`https://api.github.com/repos/${owner}/${repo}/commits?per_page=1`, { headers }),
      fetch(`https://api.github.com/repos/${owner}/${repo}/readme`, {
        headers: {
          "User-Agent": "sendcms-promo-studio",
          Accept: "application/vnd.github.raw",
        },
      }),
    ]);

    if (!repoRes.ok) {
      if (key === "dashingmza/sendcms") {
        return VERIFIED_SENDCMS_SNAPSHOT;
      }
      if (repoRes.status === 404) {
        throw new Error(`Repository "${owner}/${repo}" was not found on GitHub.`);
      }
      throw new Error(`GitHub API returned HTTP ${repoRes.status}`);
    }

    const repoJson = (await repoRes.json()) as Record<string, unknown>;
    const defaultBranch = String(repoJson.default_branch ?? "main");
    const contentsJson = contentsRes.ok
      ? ((await contentsRes.json()) as Array<{ name: string; type: string }>)
      : [];
    const langsJson = langsRes.ok
      ? ((await langsRes.json()) as Record<string, number>)
      : {};
    const commitsJson = commitsRes.ok
      ? ((await commitsRes.json()) as Array<{
          sha: string;
          commit: { message: string; author: { date: string } };
        }>)
      : [];
    const readmeText = readmeRes.ok ? await readmeRes.text() : "";

    const sortedContents = Array.isArray(contentsJson)
      ? contentsJson
          .map((item) => ({
            name: item.name,
            type: (item.type === "dir" ? "dir" : "file") as "dir" | "file",
          }))
          .sort((a, b) => {
            if (a.type !== b.type) return a.type === "dir" ? -1 : 1;
            return a.name.localeCompare(b.name);
          })
      : [];

    const actualOwner = String((repoJson.owner as { login?: string } | undefined)?.login ?? owner);
    const actualName = String(repoJson.name ?? repo);
    const fullName = String(repoJson.full_name ?? `${actualOwner}/${actualName}`);
    const homepage = String(repoJson.homepage ?? "");
    const avatarUrl = String((repoJson.owner as { avatar_url?: string } | undefined)?.avatar_url ?? "");

    // Resolve images server-side as data URLs so HTML5 Canvas export never hits CORS tainting
    const readmeLogoUrl = extractReadmeLogoCandidate(readmeText, actualOwner, actualName, defaultBranch);
    let faviconCandidate: string | null = null;
    if (homepage) {
      try {
        const hp = new URL(homepage.startsWith("http") ? homepage : `https://${homepage}`);
        faviconCandidate = `${hp.origin}/favicon.png`;
      } catch {
        faviconCandidate = null;
      }
    }

    const [ownerAvatarDataUrl, repoLogoDataUrl, hpFaviconDataUrl] = await Promise.all([
      avatarUrl ? fetchImageAsDataUrl(avatarUrl) : Promise.resolve(undefined),
      readmeLogoUrl ? fetchImageAsDataUrl(readmeLogoUrl) : Promise.resolve(undefined),
      faviconCandidate ? fetchImageAsDataUrl(faviconCandidate) : Promise.resolve(undefined),
    ]);

    const latest = commitsJson[0];
    const data: RepoMetadata = {
      owner: actualOwner,
      name: actualName,
      fullName,
      description: String(repoJson.description ?? `${fullName} — open-source GitHub repository.`),
      homepage,
      stars: Number(repoJson.stargazers_count ?? 0),
      forks: Number(repoJson.forks_count ?? 0),
      watchers: Number(repoJson.subscribers_count ?? 0),
      license: String((repoJson.license as { spdx_id?: string } | undefined)?.spdx_id ?? "MIT"),
      topics: Array.isArray(repoJson.topics) ? (repoJson.topics as string[]) : [],
      languages: langsJson,
      contents: sortedContents,
      latestCommit: latest
        ? {
            sha: latest.sha.slice(0, 7),
            message: latest.commit.message.split("\n")[0],
            date: latest.commit.author.date,
          }
        : {
            sha: "main",
            message: "Latest repository snapshot",
            date: new Date().toISOString(),
          },
      readme: readmeText,
      checkedAt: new Date().toISOString().slice(0, 10),
      source: "live",
      ownerAvatarDataUrl,
      repoLogoDataUrl,
      faviconDataUrl: hpFaviconDataUrl ?? repoLogoDataUrl,
    };

    repoCache.set(key, { data, fetchedAt: Date.now() });
    return data;
  } catch (err) {
    if (key === "dashingmza/sendcms") {
      return VERIFIED_SENDCMS_SNAPSHOT;
    }
    throw err;
  }
}

async function generateRepoVideoPlanWithGemini(repo: RepoMetadata): Promise<RepoVideoPlan> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Add it in Settings > Secrets to auto-generate scripts for new repositories.",
    );
  }

  const starLabel = formatStarLabelServer(repo.stars);
  const watermarkText = formatWatermarkHostServer(repo.homepage, repo.fullName);
  const topLangs = Object.entries(repo.languages)
    .slice(0, 5)
    .map(([l, b]) => `${l} (${b} bytes)`)
    .join(", ");
  const fileList = repo.contents
    .slice(0, 20)
    .map((c) => (c.type === "dir" ? `${c.name}/` : c.name))
    .join(", ");

  const prompt = `
Analyze this real GitHub repository and build a structured 1080x1920 GitHub-Scroll promo video plan strictly following the rules below.

REPOSITORY METADATA:
- Full Name: ${repo.fullName}
- Owner: ${repo.owner}
- Repo Name: ${repo.name}
- Description: ${repo.description}
- Homepage: ${repo.homepage || "(none)"}
- Stars: ${repo.stars} (Formatted honest star label: "${starLabel}")
- License: ${repo.license || "Open Source"}
- Topics: ${repo.topics.join(", ") || "(none)"}
- Languages: ${topLangs || "Unknown"}
- Root Files/Dirs: ${fileList}

README.md CONTENT (truncated to 12000 chars):
${(repo.readme || repo.description).slice(0, 12000)}

STRICT RULES:
1. TRUTH ONLY: Use ONLY facts explicitly present in the repository metadata, files, and README above. Never invent integrations, star counts, or benchmarks.
2. SCRIPT CHUNKS (18 to 23 chunks total, aiming for 25-35 seconds):
   - Every chunk MUST be 2 to 4 short words (fits on 1 single line).
   - Follow this exact Coverage Order:
     a) "hook" (chunks 1-3): Immediate capability claim in the first 3 seconds.
     b) "name" (chunks 4-5): Name reveal TWICE — first "It's called <Name>." then "<Name> ..."
     c) "platforms" (chunks 6-9): What it reads, integrates with, or supports from the README (grouped cleanly, 2-4 words per chunk).
     d) "differentiator" (chunks 10-11): What it eliminates or simplifies (only if stated in README; otherwise highlight core advantage).
     e) "tech-setup" & "features" (chunks 12-17): Highlight key features AND technical setup / architecture (languages, frameworks, DB/SDK/API) from the README. Do NOT read raw CLI install commands aloud.
     f) "proof" (chunks 18-19): Honest license + star count ("${starLabel}") — never inflate stars.
     g) "cta" (chunks 20-21): "Free and open" / "source on GitHub."
     h) "end-card" (last chunk): Exactly "Link in description." with showCaption: false.
   - For each chunk, list "keywords": only the 0-2 important proper nouns, tool names, platform names, or numbers in that chunk's text (matching exact token spelling).
3. VISUAL SECTIONS (rendered inside the light-mode GitHub README preview):
   - features: 5 to 7 concise [Capability, Details] pairs from the README.
   - codeLines: 5 to 8 short lines from the README's main usage/embed/API snippet (max 62 chars per line).
   - platformsHeaders: 4 short column headers, and platformsRows: 4 to 6 rows of 4 short cells each showcasing supported platforms, tools, or workflows from the README.
   - techStackRows: 5 to 8 [Layer, Tech] pairs from the README / languages / config files.
   - setupCodeLines: 4 to 8 short lines showing the README quick start / technical setup commands (max 62 chars per line).
   - envRows: 4 to 6 [Variable / Target, Purpose] pairs from README configuration, env vars, or deployment targets.
`;

  const response = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: prompt,
    config: {
      systemInstruction:
        "You are a concise technical video scriptwriter and GitHub repository analyst. Output strictly valid JSON matching the schema. Never invent facts not present in the README or repo metadata.",
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          displayTitle: { type: Type.STRING },
          tagline: { type: Type.STRING },
          badges: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                value: { type: Type.STRING },
                color: { type: Type.STRING },
              },
              required: ["label", "value", "color"],
            },
          },
          featuresTitle: { type: Type.STRING },
          features: {
            type: Type.ARRAY,
            items: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          codeSnippetTitle: { type: Type.STRING },
          codeLines: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          platformsTitle: { type: Type.STRING },
          platformsHeaders: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          platformsRows: {
            type: Type.ARRAY,
            items: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          techStackTitle: { type: Type.STRING },
          techStackRows: {
            type: Type.ARRAY,
            items: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          setupTitle: { type: Type.STRING },
          setupCodeLines: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          envTitle: { type: Type.STRING },
          envRows: {
            type: Type.ARRAY,
            items: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          chunks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                text: { type: Type.STRING },
                keywords: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                beat: { type: Type.STRING },
                showCaption: { type: Type.BOOLEAN },
              },
              required: ["text", "keywords", "beat", "showCaption"],
            },
          },
        },
        required: [
          "displayTitle",
          "tagline",
          "badges",
          "featuresTitle",
          "features",
          "codeSnippetTitle",
          "codeLines",
          "platformsTitle",
          "platformsHeaders",
          "platformsRows",
          "techStackTitle",
          "techStackRows",
          "setupTitle",
          "setupCodeLines",
          "envTitle",
          "envRows",
          "chunks",
        ],
      },
    },
  });

  const rawJson = (response.text ?? "{}").trim();
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;

  const validBeats = new Set([
    "hook",
    "name",
    "platforms",
    "differentiator",
    "tech-setup",
    "features",
    "proof",
    "cta",
    "end-card",
  ]);

  const rawChunks = Array.isArray(parsed.chunks) ? parsed.chunks : [];
  const normalizedChunks: CaptionChunk[] = rawChunks.map((c, idx) => {
    const item = c as {
      text?: string;
      keywords?: string[];
      beat?: string;
      showCaption?: boolean;
    };
    const text = String(item.text || "").trim() || repo.name;
    const wordCount = Math.max(1, text.split(/\s+/).length);
    const beat = validBeats.has(String(item.beat))
      ? (item.beat as CaptionChunk["beat"])
      : idx === rawChunks.length - 1
        ? "end-card"
        : "features";
    const isEnd = beat === "end-card";

    return {
      id: `c${String(idx + 1).padStart(2, "0")}`,
      text,
      keywords: Array.isArray(item.keywords) ? item.keywords.map(String) : [],
      beat,
      defaultSpeechSec: Math.min(1.35, Math.max(0.75, 0.42 + wordCount * 0.22)),
      pauseAfterSec: isEnd ? 0.45 : 0.38,
      showCaption: isEnd ? false : item.showCaption !== false,
    };
  });

  // Ensure an end-card chunk always exists
  if (!normalizedChunks.some((c) => c.beat === "end-card")) {
    normalizedChunks.push({
      id: `c${String(normalizedChunks.length + 1).padStart(2, "0")}`,
      text: "Link in description.",
      keywords: [],
      beat: "end-card",
      defaultSpeechSec: 1.05,
      pauseAfterSec: 0.45,
      showCaption: false,
    });
  }

  const normalizePairRows = (rows: unknown, fallback: Array<[string, string]>): Array<[string, string]> => {
    if (!Array.isArray(rows) || rows.length === 0) return fallback;
    return rows.slice(0, 9).map((r) => {
      const arr = Array.isArray(r) ? r : [];
      return [String(arr[0] ?? "").slice(0, 32), String(arr[1] ?? "").slice(0, 74)];
    });
  };

  const normalizeQuadRows = (
    rows: unknown,
    fallback: Array<[string, string, string, string]>,
  ): Array<[string, string, string, string]> => {
    if (!Array.isArray(rows) || rows.length === 0) return fallback;
    return rows.slice(0, 6).map((r) => {
      const arr = Array.isArray(r) ? r : [];
      return [
        String(arr[0] ?? "").slice(0, 22),
        String(arr[1] ?? "").slice(0, 28),
        String(arr[2] ?? "").slice(0, 26),
        String(arr[3] ?? "").slice(0, 22),
      ];
    });
  };

  const rawHeaders = Array.isArray(parsed.platformsHeaders) ? parsed.platformsHeaders : [];
  const platformsHeaders: [string, string, string, string] = [
    String(rawHeaders[0] ?? "Component"),
    String(rawHeaders[1] ?? "Scope"),
    String(rawHeaders[2] ?? "Interface"),
    String(rawHeaders[3] ?? "Benefit"),
  ];

  const langRows: Array<[string, string]> = Object.entries(repo.languages)
    .slice(0, 4)
    .map(([lang, bytes]) => {
      const total = Object.values(repo.languages).reduce((a, b) => a + b, 0) || 1;
      return [lang, `${((bytes / total) * 100).toFixed(1)}% codebase`];
    });

  return {
    displayTitle: String(parsed.displayTitle || `${repo.name} — ${repo.description}`).slice(0, 96),
    tagline: String(parsed.tagline || repo.description).slice(0, 360),
    badges:
      Array.isArray(parsed.badges) && parsed.badges.length > 0
        ? (parsed.badges as Array<{ label?: string; value?: string; color?: string }>)
            .slice(0, 4)
            .map((b) => ({
              label: String(b.label ?? "repo").slice(0, 14),
              value: String(b.value ?? repo.license).slice(0, 14),
              color: /^#[0-9a-f]{3,6}$/i.test(String(b.color ?? ""))
                ? String(b.color)
                : "#007EC6",
            }))
        : [
            { label: "license", value: repo.license || "OSS", color: "#44CC11" },
            { label: "stars", value: starLabel, color: "#007EC6" },
          ],
    featuresTitle: String(parsed.featuresTitle || "Key Features"),
    features: normalizePairRows(parsed.features, [
      ["Repository", repo.fullName],
      ["License", `${repo.license} open source`],
    ]),
    codeSnippetTitle: String(parsed.codeSnippetTitle || "Usage & Integration"),
    codeLines:
      Array.isArray(parsed.codeLines) && parsed.codeLines.length > 0
        ? parsed.codeLines.slice(0, 8).map((l) => String(l).slice(0, 68))
        : [`git clone https://github.com/${repo.fullName}.git`],
    platformsTitle: String(parsed.platformsTitle || "Supported Platforms & Ecosystem"),
    platformsHeaders,
    platformsRows: normalizeQuadRows(parsed.platformsRows, [
      [repo.name, "Core repository", repo.license, "Open source"],
    ]),
    techStackTitle: String(parsed.techStackTitle || "Tech Stack & Architecture"),
    techStackRows: normalizePairRows(
      parsed.techStackRows,
      langRows.length > 0 ? langRows : [["License", repo.license]],
    ),
    setupTitle: String(parsed.setupTitle || "Quick Start & Technical Setup"),
    setupCodeLines:
      Array.isArray(parsed.setupCodeLines) && parsed.setupCodeLines.length > 0
        ? parsed.setupCodeLines.slice(0, 8).map((l) => String(l).slice(0, 68))
        : [`git clone https://github.com/${repo.fullName}.git`],
    envTitle: String(parsed.envTitle || "Configuration & Deployment"),
    envRows: normalizePairRows(parsed.envRows, [
      ["Repository", `github.com/${repo.fullName}`],
      ["License", repo.license || "Open source"],
    ]),
    watermarkText,
    starLabel,
    chunks: normalizedChunks,
  };
}

// Parse WAV PCM data, trim leading/trailing near-silence so inter-chunk pauses stay exact
function processWavChunk(wavBuffer: Buffer): { wavBase64: string; durationSec: number } {
  const SAMPLE_RATE = 24000;
  if (wavBuffer.length <= 44 || wavBuffer.toString("ascii", 0, 4) !== "RIFF") {
    return {
      wavBase64: wavBuffer.toString("base64"),
      durationSec: Math.max(0.5, (wavBuffer.length - 44) / (SAMPLE_RATE * 2)),
    };
  }

  let offset = 12;
  let dataStart = 44;
  let dataSize = wavBuffer.length - 44;
  while (offset + 8 <= wavBuffer.length) {
    const chunkId = wavBuffer.toString("ascii", offset, offset + 4);
    const chunkSize = wavBuffer.readUInt32LE(offset + 4);
    if (chunkId === "data") {
      dataStart = offset + 8;
      dataSize = Math.min(chunkSize, wavBuffer.length - dataStart);
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  const totalSamples = Math.floor(dataSize / 2);
  if (totalSamples < 480) {
    return {
      wavBase64: wavBuffer.toString("base64"),
      durationSec: Math.max(0.35, totalSamples / SAMPLE_RATE),
    };
  }

  const threshold = 260;
  let firstActive = 0;
  let lastActive = totalSamples - 1;

  for (let i = 0; i < totalSamples; i++) {
    const s = Math.abs(wavBuffer.readInt16LE(dataStart + i * 2));
    if (s > threshold) {
      firstActive = i;
      break;
    }
  }
  for (let i = totalSamples - 1; i >= firstActive; i--) {
    const s = Math.abs(wavBuffer.readInt16LE(dataStart + i * 2));
    if (s > threshold) {
      lastActive = i;
      break;
    }
  }

  const padSamples = Math.floor(SAMPLE_RATE * 0.035);
  const startSample = Math.max(0, firstActive - padSamples);
  const endSample = Math.min(totalSamples - 1, lastActive + padSamples);
  const trimmedCount = Math.max(240, endSample - startSample + 1);

  const pcmBytes = trimmedCount * 2;
  const outWav = Buffer.alloc(44 + pcmBytes);
  outWav.write("RIFF", 0, "ascii");
  outWav.writeUInt32LE(36 + pcmBytes, 4);
  outWav.write("WAVE", 8, "ascii");
  outWav.write("fmt ", 12, "ascii");
  outWav.writeUInt32LE(16, 16);
  outWav.writeUInt16LE(1, 20);
  outWav.writeUInt16LE(1, 22);
  outWav.writeUInt32LE(SAMPLE_RATE, 24);
  outWav.writeUInt32LE(SAMPLE_RATE * 2, 28);
  outWav.writeUInt16LE(2, 32);
  outWav.writeUInt16LE(16, 34);
  outWav.write("data", 36, "ascii");
  outWav.writeUInt32LE(pcmBytes, 40);

  wavBuffer.copy(outWav, 44, dataStart + startSample * 2, dataStart + (endSample + 1) * 2);

  const fadeSamples = Math.min(120, Math.floor(trimmedCount / 4));
  for (let i = 0; i < fadeSamples; i++) {
    const gain = i / fadeSamples;
    const head = Math.round(outWav.readInt16LE(44 + i * 2) * gain);
    outWav.writeInt16LE(head, 44 + i * 2);
    const tailPos = 44 + (trimmedCount - 1 - i) * 2;
    const tail = Math.round(outWav.readInt16LE(tailPos) * gain);
    outWav.writeInt16LE(tail, tailPos);
  }

  return {
    wavBase64: outWav.toString("base64"),
    durationSec: trimmedCount / SAMPLE_RATE,
  };
}

function buildWavFromPcm(pcm: Buffer, sampleRate = 24000): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function extractPcmFromWav(wavBuffer: Buffer): Buffer {
  if (wavBuffer.length <= 44 || wavBuffer.toString("ascii", 0, 4) !== "RIFF") {
    return Buffer.alloc(0);
  }
  let offset = 12;
  while (offset + 8 <= wavBuffer.length) {
    const chunkId = wavBuffer.toString("ascii", offset, offset + 4);
    const chunkSize = wavBuffer.readUInt32LE(offset + 4);
    if (chunkId === "data") {
      const start = offset + 8;
      const end = Math.min(wavBuffer.length, start + chunkSize);
      return wavBuffer.subarray(start, end);
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  return wavBuffer.subarray(44);
}

app.get("/api/repo/search", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) {
    res.json({ items: [] });
    return;
  }

  // If query is already a GitHub URL or owner/repo, return it directly too
  const parsed = parseGitHubTarget(q);
  const searchTerm = parsed ? `${parsed.owner}/${parsed.repo}` : q;

  try {
    const r = await fetch(
      `https://api.github.com/search/repositories?q=${encodeURIComponent(searchTerm)}&sort=stars&order=desc&per_page=6`,
      {
        headers: {
          "User-Agent": "sendcms-promo-studio",
          Accept: "application/vnd.github+json",
        },
      },
    );
    if (!r.ok) {
      throw new Error(`GitHub Search API HTTP ${r.status}`);
    }
    const json = (await r.json()) as {
      items?: Array<{
        full_name: string;
        description: string | null;
        stargazers_count: number;
        language: string | null;
        homepage: string | null;
      }>;
    };
    res.json({
      items: (json.items ?? []).map((it) => ({
        fullName: it.full_name,
        description: it.description ?? "",
        stars: it.stargazers_count,
        language: it.language ?? "",
        homepage: it.homepage ?? "",
      })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "GitHub search failed";
    res.status(500).json({ error: message });
  }
});

app.get("/api/repo", async (req, res) => {
  const targetInput = String(req.query.target || "DashingMZA/sendcms");
  const parsed = parseGitHubTarget(targetInput);
  if (!parsed) {
    res.status(400).json({
      error: "Please enter a valid GitHub repository URL (e.g. https://github.com/owner/repo) or owner/repo.",
    });
    return;
  }

  try {
    const data = await fetchGitHubRepo(parsed.owner, parsed.repo);
    res.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch repository.";
    res.status(404).json({ error: message });
  }
});

app.post("/api/repo/plan", async (req, res) => {
  const { repo } = req.body as { repo?: RepoMetadata };
  if (!repo || !repo.fullName) {
    res.status(400).json({ error: "Missing repository metadata." });
    return;
  }

  try {
    const plan = await generateRepoVideoPlanWithGemini(repo);
    res.json({ plan });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to analyze repository with Gemini.";
    res.status(500).json({ error: message });
  }
});

app.post("/api/tts/generate", async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({
      error: "GEMINI_API_KEY is not configured. Add it in Settings > Secrets to generate Gemini TTS voiceover.",
    });
    return;
  }

  const { chunks, voiceName } = req.body as {
    chunks?: Array<{ id: string; text: string }>;
    voiceName?: string;
  };

  if (!Array.isArray(chunks) || chunks.length === 0) {
    res.status(400).json({ error: "Expected non-empty chunks array." });
    return;
  }

  const selectedVoice =
    voiceName && ["Puck", "Charon", "Kore", "Fenrir", "Zephyr"].includes(voiceName)
      ? voiceName
      : "Charon";

  try {
    const results: Array<{ id: string; wavBase64: string; durationSec: number }> = new Array(
      chunks.length,
    );
    const concurrency = 4;
    let cursor = 0;

    async function worker() {
      while (true) {
        const idx = cursor++;
        if (idx >= chunks!.length) break;
        const chunk = chunks![idx];

        let attempt = 0;
        let lastErr: unknown = null;
        while (attempt < 3) {
          try {
            const response = await ttsAi.models.generateContent({
              model: "gemini-3.8-flash-lite-tts",
              contents: [
                {
                  role: "user",
                  parts: [
                    {
                      text: chunk.text,
                      speechMetadata: {
                        style: "Flat, fast, clear male tech narrator, crisp brisk delivery, no filler",
                      },
                    },
                  ],
                },
              ],
              config: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: selectedVoice },
                  },
                },
              },
            });

            const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
            if (!base64Audio) {
              throw new Error(`No audio returned for chunk "${chunk.text}"`);
            }
            const processed = processWavChunk(Buffer.from(base64Audio, "base64"));
            results[idx] = { id: chunk.id, ...processed };
            lastErr = null;
            break;
          } catch (err) {
            lastErr = err;
            attempt += 1;
            await new Promise((r) => setTimeout(r, 450 * attempt));
          }
        }
        if (lastErr) {
          throw lastErr;
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, chunks.length) }, () => worker()));
    res.json({ voiceName: selectedVoice, clips: results });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate Gemini TTS voiceover";
    res.status(500).json({ error: message });
  }
});

const exportJobs = new Map<string, { dir: string; createdAt: number }>();

app.post("/api/export/start", async (_req, res) => {
  const jobId = randomUUID();
  const dir = path.join(os.tmpdir(), `sendcms-export-${jobId}`);
  await fsp.mkdir(dir, { recursive: true });
  exportJobs.set(jobId, { dir, createdAt: Date.now() });
  res.json({ jobId });
});

app.post("/api/export/frames/:jobId", async (req, res) => {
  const job = exportJobs.get(req.params.jobId);
  if (!job) {
    res.status(404).json({ error: "Export job not found." });
    return;
  }

  const { frames } = req.body as { frames?: Array<{ index: number; dataUrl: string }> };
  if (!Array.isArray(frames)) {
    res.status(400).json({ error: "Invalid frames payload." });
    return;
  }

  await Promise.all(
    frames.map(async (frame) => {
      const commaIdx = frame.dataUrl.indexOf(",");
      const b64 = commaIdx >= 0 ? frame.dataUrl.slice(commaIdx + 1) : frame.dataUrl;
      const fileName = `frame_${String(frame.index).padStart(5, "0")}.jpg`;
      await fsp.writeFile(path.join(job.dir, fileName), Buffer.from(b64, "base64"));
    }),
  );

  res.json({ saved: frames.length });
});

app.post("/api/export/finalize/:jobId", async (req, res) => {
  const jobId = req.params.jobId;
  const job = exportJobs.get(jobId);
  if (!job) {
    res.status(404).json({ error: "Export job not found." });
    return;
  }

  const { fps = 30, totalDurationSec = 30, audioClips = [], fileSlug = "repo" } = req.body as {
    fps?: number;
    totalDurationSec?: number;
    audioClips?: Array<{ startSec: number; wavBase64: string }>;
    fileSlug?: string;
  };

  try {
    const SAMPLE_RATE = 24000;
    const totalSamples = Math.max(SAMPLE_RATE, Math.ceil(totalDurationSec * SAMPLE_RATE));
    const mixBuffer = Buffer.alloc(totalSamples * 2);

    for (const clip of audioClips) {
      if (!clip.wavBase64) continue;
      const pcm = extractPcmFromWav(Buffer.from(clip.wavBase64, "base64"));
      const startSample = Math.max(0, Math.round(clip.startSec * SAMPLE_RATE));
      const clipSamples = Math.floor(pcm.length / 2);

      for (let i = 0; i < clipSamples; i++) {
        const dstIdx = startSample + i;
        if (dstIdx >= totalSamples) break;
        const existing = mixBuffer.readInt16LE(dstIdx * 2);
        const incoming = pcm.readInt16LE(i * 2);
        const summed = Math.max(-32768, Math.min(32767, existing + incoming));
        mixBuffer.writeInt16LE(summed, dstIdx * 2);
      }
    }

    const safeSlug = fileSlug.replace(/[^a-zA-Z0-9_-]+/g, "-").toLowerCase() || "repo";
    const audioPath = path.join(job.dir, "audio.wav");
    const outPath = path.join(job.dir, `${safeSlug}-promo-1080x1920.mp4`);
    await fsp.writeFile(audioPath, buildWavFromPcm(mixBuffer, SAMPLE_RATE));

    await new Promise<void>((resolve, reject) => {
      const ff = spawn("ffmpeg", [
        "-y",
        "-framerate",
        String(fps),
        "-i",
        path.join(job.dir, "frame_%05d.jpg"),
        "-i",
        audioPath,
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-preset",
        "fast",
        "-crf",
        "18",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-movflags",
        "+faststart",
        "-shortest",
        outPath,
      ]);

      let stderr = "";
      ff.stderr.on("data", (d) => {
        stderr += d.toString();
      });
      ff.on("error", reject);
      ff.on("close", (code) => {
        if (code === 0) resolve();
        else reject(new Error(`ffmpeg exited with code ${code}: ${stderr.slice(-500)}`));
      });
    });

    const stat = await fsp.stat(outPath);
    res.setHeader("Content-Type", "video/mp4");
    res.setHeader("Content-Length", String(stat.size));
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${safeSlug}-promo-1080x1920.mp4"`,
    );

    const stream = fs.createReadStream(outPath);
    stream.pipe(res);
    stream.on("close", async () => {
      exportJobs.delete(jobId);
      await fsp.rm(job.dir, { recursive: true, force: true }).catch(() => {});
    });
  } catch (err) {
    exportJobs.delete(jobId);
    await fsp.rm(job.dir, { recursive: true, force: true }).catch(() => {});
    const message = err instanceof Error ? err.message : "Failed to encode MP4";
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`GitHub Scroll Studio running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
