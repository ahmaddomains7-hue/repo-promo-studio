import "dotenv/config";
import express from "express";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { GoogleGenAI } from "@google/genai";

const PORT = 3000;
const app = express();
app.use(express.json({ limit: "60mb" }));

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

export interface RepoMetadata {
  owner: string;
  name: string;
  fullName: string;
  description: string;
  homepage: string;
  stars: number;
  forks: number;
  watchers: number;
  license: string;
  topics: string[];
  languages: Record<string, number>;
  contents: Array<{ name: string; type: "dir" | "file" }>;
  latestCommit: { sha: string; message: string; date: string };
  readme: string;
  checkedAt: string;
  source: "live" | "snapshot";
}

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

let cachedRepo: { data: RepoMetadata; fetchedAt: number } | null = null;

async function fetchSendCmsRepo(): Promise<RepoMetadata> {
  if (cachedRepo && Date.now() - cachedRepo.fetchedAt < 5 * 60 * 1000) {
    return cachedRepo.data;
  }

  try {
    const headers: Record<string, string> = {
      "User-Agent": "sendcms-promo-studio",
      Accept: "application/vnd.github+json",
    };

    const [repoRes, contentsRes, langsRes, commitsRes, readmeRes] = await Promise.all([
      fetch("https://api.github.com/repos/DashingMZA/sendcms", { headers }),
      fetch("https://api.github.com/repos/DashingMZA/sendcms/contents", { headers }),
      fetch("https://api.github.com/repos/DashingMZA/sendcms/languages", { headers }),
      fetch("https://api.github.com/repos/DashingMZA/sendcms/commits?per_page=1", { headers }),
      fetch("https://raw.githubusercontent.com/DashingMZA/sendcms/main/README.md", { headers }),
    ]);

    if (!repoRes.ok) {
      throw new Error(`GitHub API HTTP ${repoRes.status}`);
    }

    const repoJson = (await repoRes.json()) as Record<string, unknown>;
    const contentsJson = contentsRes.ok ? ((await contentsRes.json()) as Array<{ name: string; type: string }>) : [];
    const langsJson = langsRes.ok ? ((await langsRes.json()) as Record<string, number>) : VERIFIED_SENDCMS_SNAPSHOT.languages;
    const commitsJson = commitsRes.ok
      ? ((await commitsRes.json()) as Array<{ sha: string; commit: { message: string; author: { date: string } } }>)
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
      : VERIFIED_SENDCMS_SNAPSHOT.contents;

    const latest = commitsJson[0];
    const data: RepoMetadata = {
      owner: "DashingMZA",
      name: String(repoJson.name ?? "sendcms"),
      fullName: String(repoJson.full_name ?? "DashingMZA/sendcms"),
      description: String(repoJson.description ?? VERIFIED_SENDCMS_SNAPSHOT.description),
      homepage: String(repoJson.homepage ?? "https://sendcms.bond"),
      stars: Number(repoJson.stargazers_count ?? VERIFIED_SENDCMS_SNAPSHOT.stars),
      forks: Number(repoJson.forks_count ?? VERIFIED_SENDCMS_SNAPSHOT.forks),
      watchers: Number(repoJson.subscribers_count ?? VERIFIED_SENDCMS_SNAPSHOT.watchers),
      license: String((repoJson.license as { spdx_id?: string } | undefined)?.spdx_id ?? "MIT"),
      topics: Array.isArray(repoJson.topics) ? (repoJson.topics as string[]) : VERIFIED_SENDCMS_SNAPSHOT.topics,
      languages: langsJson,
      contents: sortedContents,
      latestCommit: latest
        ? {
            sha: latest.sha.slice(0, 7),
            message: latest.commit.message.split("\n")[0],
            date: latest.commit.author.date,
          }
        : VERIFIED_SENDCMS_SNAPSHOT.latestCommit,
      readme: readmeText,
      checkedAt: new Date().toISOString().slice(0, 10),
      source: "live",
    };

    cachedRepo = { data, fetchedAt: Date.now() };
    return data;
  } catch {
    return VERIFIED_SENDCMS_SNAPSHOT;
  }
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

  // Locate 'data' subchunk safely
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

  // Trim leading and trailing silence below threshold (~260 / 32768) with 35ms margin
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
  outWav.writeUInt16LE(1, 20); // PCM
  outWav.writeUInt16LE(1, 22); // Mono
  outWav.writeUInt32LE(SAMPLE_RATE, 24);
  outWav.writeUInt32LE(SAMPLE_RATE * 2, 28);
  outWav.writeUInt16LE(2, 32);
  outWav.writeUInt16LE(16, 34);
  outWav.write("data", 36, "ascii");
  outWav.writeUInt32LE(pcmBytes, 40);

  wavBuffer.copy(outWav, 44, dataStart + startSample * 2, dataStart + (endSample + 1) * 2);

  // Subtle 5ms fade-in / fade-out to avoid clicks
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

app.get("/api/repo", async (_req, res) => {
  const data = await fetchSendCmsRepo();
  res.json(data);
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

  const selectedVoice = voiceName && ["Puck", "Charon", "Kore", "Fenrir", "Zephyr"].includes(voiceName)
    ? voiceName
    : "Charon";

  try {
    const results: Array<{ id: string; wavBase64: string; durationSec: number }> = new Array(chunks.length);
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

// Export job store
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

  const { fps = 30, totalDurationSec = 30, audioClips = [] } = req.body as {
    fps?: number;
    totalDurationSec?: number;
    audioClips?: Array<{ startSec: number; wavBase64: string }>;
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

    const audioPath = path.join(job.dir, "audio.wav");
    const outPath = path.join(job.dir, "sendcms-promo-1080x1920.mp4");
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
    res.setHeader("Content-Disposition", 'attachment; filename="sendcms-promo-1080x1920.mp4"');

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
    console.log(`SendCMS Promo Studio running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
