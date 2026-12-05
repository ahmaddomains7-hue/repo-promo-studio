import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  ExternalLink,
  Film,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  buildGitHubPageCanvas,
  buildMonotonicCameraKeyframes,
  renderVideoFrame,
  type PageAnchors,
  type RendererAssets,
} from "./video/renderer.ts";
import {
  buildTimelinePlan,
  DEFAULT_SENDCMS_VIDEO_PLAN,
  formatStarLabel,
  formatWatermarkHost,
} from "./video/script.ts";
import type {
  CaptionChunk,
  RepoMetadata,
  RepoVideoPlan,
  TimedChunk,
} from "./video/types.ts";

const VIDEO_FPS = 30;
const VOICE_OPTIONS = [
  { id: "Charon", label: "Charon (Narrator)" },
  { id: "Puck", label: "Puck (Crisp)" },
  { id: "Fenrir", label: "Fenrir (Deep)" },
  { id: "Kore", label: "Kore (Neutral)" },
  { id: "Zephyr", label: "Zephyr (Bright)" },
];

const BEAT_LABELS: Record<CaptionChunk["beat"], string> = {
  hook: "Hook",
  name: "Name Reveal",
  platforms: "Platforms",
  differentiator: "Differentiator",
  "tech-setup": "Tech Stack",
  features: "Features & Setup",
  proof: "Proof",
  cta: "CTA",
  "end-card": "End Card",
};

interface SearchResultItem {
  fullName: string;
  description: string;
  stars: number;
  language: string;
  homepage: string;
}

function loadImage(src: string | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes.buffer;
}

function formatSec(sec: number): string {
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const rem = clamped - mins * 60;
  return `${String(mins).padStart(2, "0")}:${rem.toFixed(1).padStart(4, "0")}`;
}

function looksLikeRepoTarget(value: string): boolean {
  const trimmed = value.trim();
  if (/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+/i.test(trimmed)) return true;
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(trimmed)) return true;
  return false;
}

function buildBasicStructuralPlan(repo: RepoMetadata): RepoVideoPlan {
  const langs = Object.keys(repo.languages).slice(0, 4);
  const starLabel = formatStarLabel(repo.stars);
  const watermarkText = formatWatermarkHost(repo);
  const shortDesc = (repo.description || `${repo.name} open source repository`).slice(0, 120);

  return {
    displayTitle: `${repo.name} — ${shortDesc}`,
    tagline: repo.description || `Open source repository by ${repo.owner}.`,
    badges: [
      { label: "license", value: repo.license || "OSS", color: "#44CC11" },
      { label: "stars", value: starLabel, color: "#007EC6" },
    ],
    featuresTitle: "Key Features",
    features: [
      ["Repository", repo.fullName],
      ["Description", shortDesc],
      ["Topics", repo.topics.slice(0, 5).join(", ") || "Open source"],
      ["Languages", langs.join(", ") || "Multi-language"],
      ["License", `${repo.license || "MIT"} open source`],
    ],
    codeSnippetTitle: "Clone Repository",
    codeLines: [
      `git clone https://github.com/${repo.fullName}.git`,
      `cd ${repo.name}`,
    ],
    platformsTitle: "Repository Overview",
    platformsHeaders: ["Item", "Details", "Source", "Status"],
    platformsRows: [
      [repo.name, shortDesc.slice(0, 26), repo.owner, "Open Source"],
      ["Codebase", langs[0] || "Source", repo.license || "OSS", starLabel],
    ],
    techStackTitle: "Languages & Stack",
    techStackRows:
      langs.length > 0
        ? langs.map((l) => [l, `${repo.languages[l].toLocaleString()} bytes`])
        : [["License", repo.license || "Open source"]],
    setupTitle: "Technical Setup",
    setupCodeLines: [
      `git clone https://github.com/${repo.fullName}.git`,
      `cd ${repo.name}`,
    ],
    envTitle: "Project Metadata",
    envRows: [
      ["Homepage", watermarkText],
      ["License", repo.license || "Open source"],
      ["Stars", starLabel],
    ],
    watermarkText,
    starLabel,
    chunks: [
      {
        id: "c01",
        text: "This open source",
        keywords: [],
        beat: "hook",
        defaultSpeechSec: 0.95,
        pauseAfterSec: 0.36,
        showCaption: true,
      },
      {
        id: "c02",
        text: `project is ${repo.name}.`,
        keywords: [`${repo.name}.`],
        beat: "name",
        defaultSpeechSec: 1.05,
        pauseAfterSec: 0.42,
        showCaption: true,
      },
      {
        id: "c03",
        text: `${repo.name} is built`,
        keywords: [repo.name],
        beat: "name",
        defaultSpeechSec: 1.0,
        pauseAfterSec: 0.38,
        showCaption: true,
      },
      {
        id: "c04",
        text: `with ${langs[0] || "open"} code.`,
        keywords: [langs[0] || "open"],
        beat: "tech-setup",
        defaultSpeechSec: 1.0,
        pauseAfterSec: 0.42,
        showCaption: true,
      },
      {
        id: "c05",
        text: `${repo.license || "Open"} licensed with`,
        keywords: [repo.license || "Open"],
        beat: "proof",
        defaultSpeechSec: 1.0,
        pauseAfterSec: 0.38,
        showCaption: true,
      },
      {
        id: "c06",
        text: `${starLabel} on GitHub.`,
        keywords: ["GitHub."],
        beat: "proof",
        defaultSpeechSec: 1.05,
        pauseAfterSec: 0.44,
        showCaption: true,
      },
      {
        id: "c07",
        text: "Link in description.",
        keywords: [],
        beat: "end-card",
        defaultSpeechSec: 1.05,
        pauseAfterSec: 0.45,
        showCaption: false,
      },
    ],
  };
}

export default function App() {
  const [repoInput, setRepoInput] = useState("https://github.com/DashingMZA/sendcms");
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [repoStatus, setRepoStatus] = useState<{
    loading: boolean;
    stage: string;
    error: string | null;
  }>({ loading: false, stage: "", error: null });

  const [repo, setRepo] = useState<RepoMetadata | null>(null);
  const [videoPlan, setVideoPlan] = useState<RepoVideoPlan>(DEFAULT_SENDCMS_VIDEO_PLAN);
  const [assetsReady, setAssetsReady] = useState(false);
  const assetsRef = useRef<RendererAssets>({
    logoImg: null,
    faviconImg: null,
    ownerImg: null,
  });

  const [chunks, setChunks] = useState<CaptionChunk[]>(DEFAULT_SENDCMS_VIDEO_PLAN.chunks);
  const [voiceName, setVoiceName] = useState("Charon");
  const [ttsClips, setTtsClips] = useState<
    Record<string, { durationSec: number; wavBase64: string }>
  >({});
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"script" | "setup" | "spec">("script");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);

  const [exportState, setExportState] = useState<{
    busy: boolean;
    progress: number;
    phase: string;
    downloadUrl: string | null;
    error: string | null;
  }>({
    busy: false,
    progress: 0,
    phase: "",
    downloadUrl: null,
    error: null,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const anchorsRef = useRef<PageAnchors | null>(null);
  const blurScratchRef = useRef<HTMLCanvasElement | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const decodedBuffersRef = useRef<Map<string, AudioBuffer>>(new Map());
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const rafRef = useRef<number | null>(null);
  const playheadRef = useRef(0);
  const lastFrameTimeRef = useRef<number | null>(null);
  const autoTtsTriggeredRef = useRef(false);

  const plan = useMemo(() => buildTimelinePlan(chunks, ttsClips), [chunks, ttsClips]);
  const keyframes = useMemo(() => {
    if (!anchorsRef.current) {
      return [{ timeSec: 0, cropX: 0, cropY: 0, cropW: 960 }];
    }
    return buildMonotonicCameraKeyframes(plan, anchorsRef.current);
  }, [plan, repo, videoPlan, assetsReady]);

  const stopScheduledAudio = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    activeSourcesRef.current = [];
  }, []);

  const generateVoiceover = useCallback(
    async (selectedVoice = voiceName, targetChunks = chunks) => {
      setTtsLoading(true);
      setTtsError(null);
      try {
        const res = await fetch("/api/tts/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            voiceName: selectedVoice,
            chunks: targetChunks.map((c) => ({ id: c.id, text: c.text })),
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          clips?: Array<{ id: string; wavBase64: string; durationSec: number }>;
        };
        if (!res.ok || !data.clips) {
          throw new Error(data.error || "Failed to generate Gemini TTS voiceover.");
        }
        const nextMap: Record<string, { durationSec: number; wavBase64: string }> = {};
        for (const clip of data.clips) {
          nextMap[clip.id] = {
            durationSec: clip.durationSec,
            wavBase64: clip.wavBase64,
          };
        }
        setTtsClips(nextMap);
      } catch (err) {
        setTtsError(err instanceof Error ? err.message : "Voiceover generation failed.");
      } finally {
        setTtsLoading(false);
      }
    },
    [chunks, voiceName],
  );

  // Load any GitHub repo by URL or owner/repo and generate its script + visual sections
  const loadRepository = useCallback(
    async (target: string, shouldGenerateTts = true) => {
      setIsPlaying(false);
      stopScheduledAudio();
      setSearchResults([]);
      setAssetsReady(false);
      setTtsError(null);
      setExportState((prev) => {
        if (prev.downloadUrl) URL.revokeObjectURL(prev.downloadUrl);
        return { busy: false, progress: 0, phase: "", downloadUrl: null, error: null };
      });
      setRepoStatus({ loading: true, stage: "Fetching repository from GitHub...", error: null });

      try {
        const res = await fetch(`/api/repo?target=${encodeURIComponent(target)}`);
        const repoData = (await res.json()) as RepoMetadata & { error?: string };
        if (!res.ok || !repoData.fullName) {
          throw new Error(repoData.error || "Could not fetch repository.");
        }

        const isSendCms = repoData.fullName.toLowerCase() === "dashingmza/sendcms";
        const [logoImg, faviconImg, ownerImg] = await Promise.all([
          loadImage(isSendCms ? "/repo/logo.png" : repoData.repoLogoDataUrl),
          loadImage(isSendCms ? "/repo/favicon.png" : repoData.faviconDataUrl),
          loadImage(isSendCms ? "/repo/owner.png" : repoData.ownerAvatarDataUrl),
          document.fonts.ready.then(() => null),
        ]);

        assetsRef.current = { logoImg, faviconImg, ownerImg };

        let nextPlan: RepoVideoPlan;
        if (isSendCms) {
          nextPlan = DEFAULT_SENDCMS_VIDEO_PLAN;
        } else {
          setRepoStatus({
            loading: true,
            stage: `Analyzing ${repoData.fullName} README & technical setup with Gemini...`,
            error: null,
          });
          const planRes = await fetch("/api/repo/plan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ repo: repoData }),
          });
          const planJson = (await planRes.json()) as {
            plan?: RepoVideoPlan;
            error?: string;
          };
          if (!planRes.ok || !planJson.plan) {
            nextPlan = buildBasicStructuralPlan(repoData);
            setRepoStatus({
              loading: false,
              stage: "",
              error: planJson.error || "Gemini analysis failed; loaded basic README structure.",
            });
          } else {
            nextPlan = planJson.plan;
            setRepoStatus({ loading: false, stage: "", error: null });
          }
        }

        if (isSendCms) {
          setRepoStatus({ loading: false, stage: "", error: null });
        }

        setRepoInput(`https://github.com/${repoData.fullName}`);
        setRepo(repoData);
        setVideoPlan(nextPlan);
        setChunks(nextPlan.chunks);
        setTtsClips({});
        playheadRef.current = 0;
        setPlayheadSec(0);

        const built = buildGitHubPageCanvas(repoData, nextPlan, assetsRef.current);
        pageCanvasRef.current = built.canvas;
        anchorsRef.current = built.anchors;
        if (!blurScratchRef.current) {
          const scratch = document.createElement("canvas");
          scratch.width = 135;
          scratch.height = 240;
          blurScratchRef.current = scratch;
        }
        setAssetsReady(true);

        if (shouldGenerateTts) {
          generateVoiceover(voiceName, nextPlan.chunks);
        }
      } catch (err) {
        setRepoStatus({
          loading: false,
          stage: "",
          error: err instanceof Error ? err.message : "Failed to load repository.",
        });
        setAssetsReady(Boolean(repo));
      }
    },
    [generateVoiceover, repo, stopScheduledAudio, voiceName],
  );

  const handleRepoSearchOrFetch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = repoInput.trim();
    if (!q) return;

    if (looksLikeRepoTarget(q)) {
      await loadRepository(q, true);
      return;
    }

    setRepoStatus({ loading: true, stage: `Searching GitHub for "${q}"...`, error: null });
    try {
      const res = await fetch(`/api/repo/search?q=${encodeURIComponent(q)}`);
      const json = (await res.json()) as { items?: SearchResultItem[]; error?: string };
      if (!res.ok) throw new Error(json.error || "Search failed");
      const items = json.items ?? [];
      setSearchResults(items);
      if (items.length === 0) {
        setRepoStatus({
          loading: false,
          stage: "",
          error: `No public GitHub repositories matched "${q}".`,
        });
      } else {
        setRepoStatus({ loading: false, stage: "", error: null });
      }
    } catch (err) {
      setRepoStatus({
        loading: false,
        stage: "",
        error: err instanceof Error ? err.message : "Search failed.",
      });
    }
  };

  // Initial load of default SendCMS repo
  useEffect(() => {
    if (autoTtsTriggeredRef.current) return;
    autoTtsTriggeredRef.current = true;
    loadRepository("DashingMZA/sendcms", true);
  }, [loadRepository]);

  // Rebuild offscreen page canvas when repo/videoPlan changes
  useEffect(() => {
    if (!repo || !assetsReady) return;
    const built = buildGitHubPageCanvas(repo, videoPlan, assetsRef.current);
    pageCanvasRef.current = built.canvas;
    anchorsRef.current = built.anchors;
  }, [repo, videoPlan, assetsReady]);

  const drawAtTime = useCallback(
    (t: number) => {
      const canvas = canvasRef.current;
      const pageCanvas = pageCanvasRef.current;
      const blurScratch = blurScratchRef.current;
      const anchors = anchorsRef.current;
      if (!canvas || !pageCanvas || !blurScratch || !anchors || !repo) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      renderVideoFrame(
        ctx,
        pageCanvas,
        blurScratch,
        anchors.totalLogicalH,
        repo,
        videoPlan,
        assetsRef.current,
        plan,
        keyframes,
        t,
      );
    },
    [repo, videoPlan, plan, keyframes],
  );

  useEffect(() => {
    drawAtTime(playheadRef.current);
  }, [drawAtTime, assetsReady]);

  const scheduleAudioFrom = useCallback(
    async (startSec: number, timedChunks: TimedChunk[]) => {
      stopScheduledAudio();
      if (isMuted) return;

      const hasAnyClip = timedChunks.some((c) => Boolean(c.wavBase64));
      if (!hasAnyClip) return;

      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioContext();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      const now = ctx.currentTime;
      for (const chunk of timedChunks) {
        if (!chunk.wavBase64 || chunk.speechEndSec <= startSec) continue;
        let buffer = decodedBuffersRef.current.get(chunk.wavBase64);
        if (!buffer) {
          buffer = await ctx.decodeAudioData(base64ToArrayBuffer(chunk.wavBase64));
          decodedBuffersRef.current.set(chunk.wavBase64, buffer);
        }

        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(ctx.destination);

        const delay = Math.max(0, chunk.startSec - startSec);
        const offset = Math.max(0, startSec - chunk.startSec);
        src.start(now + delay, offset);
        activeSourcesRef.current.push(src);
      }
    },
    [isMuted, stopScheduledAudio],
  );

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastFrameTimeRef.current = null;
      stopScheduledAudio();
      return;
    }

    scheduleAudioFrom(playheadRef.current, plan.chunks);

    const tick = (nowMs: number) => {
      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = nowMs;
      }
      const dt = (nowMs - lastFrameTimeRef.current) / 1000;
      lastFrameTimeRef.current = nowMs;

      let next = playheadRef.current + dt;
      if (next >= plan.totalDurationSec) {
        if (isLooping) {
          next = 0;
          scheduleAudioFrom(0, plan.chunks);
        } else {
          playheadRef.current = plan.totalDurationSec;
          setPlayheadSec(plan.totalDurationSec);
          drawAtTime(plan.totalDurationSec);
          setIsPlaying(false);
          return;
        }
      }

      playheadRef.current = next;
      setPlayheadSec(next);
      drawAtTime(next);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      stopScheduledAudio();
    };
  }, [isPlaying, isLooping, plan, drawAtTime, scheduleAudioFrom, stopScheduledAudio]);

  useEffect(() => {
    if (!isPlaying) return;
    if (isMuted) {
      stopScheduledAudio();
    } else {
      scheduleAudioFrom(playheadRef.current, plan.chunks);
    }
  }, [isMuted, isPlaying, plan.chunks, scheduleAudioFrom, stopScheduledAudio]);

  const seekTo = useCallback(
    (targetSec: number) => {
      const clamped = Math.max(0, Math.min(plan.totalDurationSec, targetSec));
      playheadRef.current = clamped;
      setPlayheadSec(clamped);
      drawAtTime(clamped);
      if (isPlaying) {
        scheduleAudioFrom(clamped, plan.chunks);
      }
    },
    [plan, drawAtTime, isPlaying, scheduleAudioFrom],
  );

  const previewSingleChunk = useCallback(
    async (chunk: TimedChunk) => {
      seekTo(chunk.startSec);
      if (!chunk.wavBase64) return;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioContext();
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") await ctx.resume();
      stopScheduledAudio();
      let buffer = decodedBuffersRef.current.get(chunk.wavBase64);
      if (!buffer) {
        buffer = await ctx.decodeAudioData(base64ToArrayBuffer(chunk.wavBase64));
        decodedBuffersRef.current.set(chunk.wavBase64, buffer);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.start();
      activeSourcesRef.current.push(src);
    },
    [seekTo, stopScheduledAudio],
  );

  const exportMp4 = useCallback(async () => {
    if (!repo || !pageCanvasRef.current || !blurScratchRef.current || !anchorsRef.current) return;
    setIsPlaying(false);
    setExportState((prev) => {
      if (prev.downloadUrl) URL.revokeObjectURL(prev.downloadUrl);
      return {
        busy: true,
        progress: 2,
        phase: "Preparing 1080×1920 render job...",
        downloadUrl: null,
        error: null,
      };
    });

    try {
      const startRes = await fetch("/api/export/start", { method: "POST" });
      const { jobId, error: startErr } = (await startRes.json()) as {
        jobId?: string;
        error?: string;
      };
      if (!startRes.ok || !jobId) {
        throw new Error(startErr || "Could not start export job.");
      }

      const offscreen = document.createElement("canvas");
      offscreen.width = 1080;
      offscreen.height = 1920;
      const offCtx = offscreen.getContext("2d")!;

      const totalFrames = Math.ceil(plan.totalDurationSec * VIDEO_FPS);
      const batchSize = 24;

      for (let startIdx = 0; startIdx < totalFrames; startIdx += batchSize) {
        const endIdx = Math.min(totalFrames, startIdx + batchSize);
        const batch: Array<{ index: number; dataUrl: string }> = [];

        for (let f = startIdx; f < endIdx; f++) {
          const t = f / VIDEO_FPS;
          renderVideoFrame(
            offCtx,
            pageCanvasRef.current,
            blurScratchRef.current,
            anchorsRef.current.totalLogicalH,
            repo,
            videoPlan,
            assetsRef.current,
            plan,
            keyframes,
            t,
          );
          batch.push({
            index: f,
            dataUrl: offscreen.toDataURL("image/jpeg", 0.92),
          });
        }

        const uploadRes = await fetch(`/api/export/frames/${jobId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ frames: batch }),
        });
        if (!uploadRes.ok) {
          throw new Error("Failed while uploading rendered video frames.");
        }

        const pct = Math.round((endIdx / totalFrames) * 84) + 4;
        setExportState((s) => ({
          ...s,
          progress: pct,
          phase: `Rendered frame ${endIdx} of ${totalFrames} (30 fps)`,
        }));

        await new Promise((r) => setTimeout(r, 0));
      }

      setExportState((s) => ({
        ...s,
        progress: 92,
        phase: "Encoding H.264 MP4 + AAC audio with FFmpeg...",
      }));

      const audioClips = plan.chunks
        .filter((c) => Boolean(c.wavBase64))
        .map((c) => ({ startSec: c.startSec, wavBase64: c.wavBase64! }));

      const finalRes = await fetch(`/api/export/finalize/${jobId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fps: VIDEO_FPS,
          totalDurationSec: plan.totalDurationSec,
          audioClips,
          fileSlug: repo.name,
        }),
      });

      if (!finalRes.ok) {
        const errJson = (await finalRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || "FFmpeg MP4 encoding failed.");
      }

      const blob = await finalRes.blob();
      const url = URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = `${repo.name}-promo-1080x1920.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();

      setExportState({
        busy: false,
        progress: 100,
        phase: "Export complete",
        downloadUrl: url,
        error: null,
      });
    } catch (err) {
      setExportState({
        busy: false,
        progress: 0,
        phase: "",
        downloadUrl: null,
        error: err instanceof Error ? err.message : "MP4 export failed.",
      });
    }
  }, [repo, videoPlan, plan, keyframes]);

  const updateChunkField = (
    id: string,
    field: "text" | "keywords",
    value: string,
  ) => {
    setChunks((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        if (field === "text") return { ...c, text: value };
        return {
          ...c,
          keywords: value
            .split(",")
            .map((k) => k.trim())
            .filter(Boolean),
        };
      }),
    );
  };

  const activeChunk = plan.chunks.find(
    (c) => playheadSec >= c.startSec && playheadSec < c.endSec,
  );
  const generatedCount = Object.keys(ttsClips).length;

  const quickJumps = useMemo(() => {
    const beats: Array<{ label: string; beat: CaptionChunk["beat"] }> = [
      { label: "Repo Root", beat: "hook" },
      { label: "README Hero", beat: "name" },
      { label: "Platforms", beat: "platforms" },
      { label: "Tech Stack", beat: "tech-setup" },
      { label: "Features & Setup", beat: "features" },
      { label: "Proof", beat: "proof" },
      { label: "End Card", beat: "end-card" },
    ];
    return beats
      .map((b) => {
        const match = plan.chunks.find((c) => c.beat === b.beat);
        return match ? { label: b.label, timeSec: match.startSec } : null;
      })
      .filter((x): x is { label: string; timeSec: number } => Boolean(x));
  }, [plan]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zones — Wordmark, 4 single-line links, 1 primary CTA */}
      <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-8">
        <a
          href="/"
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          GitHub Scroll Studio
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => setActiveTab("script")}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === "script" ? "text-slate-900 font-semibold" : "hover:text-slate-900"
            }`}
          >
            Script & Captions
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("setup")}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === "setup" ? "text-slate-900 font-semibold" : "hover:text-slate-900"
            }`}
          >
            Features & Setup
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("spec")}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === "spec" ? "text-slate-900 font-semibold" : "hover:text-slate-900"
            }`}
          >
            Video Spec
          </button>
          <a
            href={`https://github.com/${repo?.fullName ?? "DashingMZA/sendcms"}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap shrink-0 transition-colors"
          >
            <span>GitHub Repo</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={exportMp4}
            disabled={!assetsReady || exportState.busy || repoStatus.loading}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {exportState.busy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>{exportState.busy ? "Exporting..." : "Export MP4"}</span>
          </button>
        </div>
      </header>

      {/* Paste Repo URL / Search Bar */}
      <div className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-[1440px] mx-auto space-y-2.5">
          <form
            onSubmit={handleRepoSearchOrFetch}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={repoInput}
                onChange={(e) => setRepoInput(e.target.value)}
                placeholder="Paste GitHub URL (https://github.com/owner/repo), owner/repo, or search keyword..."
                aria-label="GitHub repository URL or search query"
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-400"
              />
            </div>
            <button
              type="submit"
              disabled={repoStatus.loading || !repoInput.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0A3A82] hover:bg-[#082E69] rounded-lg disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {repoStatus.loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span>
                {repoStatus.loading
                  ? "Building Video..."
                  : looksLikeRepoTarget(repoInput)
                    ? "Fetch & Build Video"
                    : "Search GitHub"}
              </span>
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-medium text-slate-600">Examples:</span>
              {[
                "DashingMZA/sendcms",
                "Panniantong/Agent-Reach",
                "better-auth/better-auth",
                "withastro/astro",
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  disabled={repoStatus.loading}
                  onClick={() => loadRepository(sample, true)}
                  className="text-[#0969DA] hover:underline font-mono whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {sample}
                </button>
              ))}
            </div>
            {repoStatus.stage && (
              <span className="font-medium text-slate-700">{repoStatus.stage}</span>
            )}
          </div>

          {repoStatus.error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {repoStatus.error}
            </div>
          )}

          {searchResults.length > 0 && (
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 bg-slate-50">
              {searchResults.map((item) => (
                <button
                  key={item.fullName}
                  type="button"
                  onClick={() => loadRepository(item.fullName, true)}
                  className="w-full text-left px-4 py-2.5 hover:bg-white transition-colors flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0969DA] truncate">
                      {item.fullName}
                    </div>
                    <div className="text-xs text-slate-600 truncate mt-0.5">
                      {item.description || "No description"}
                    </div>
                  </div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
                    {item.language ? `${item.language} · ` : ""}
                    {formatStarLabel(item.stars)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main 2-column Studio Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: 9:16 Vertical Video Player Viewport */}
        <section className="lg:col-span-5 flex flex-col items-center bg-white border border-slate-200 rounded-xl p-5">
          <div className="w-full flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div className="min-w-0">
              <h1 className="text-base font-bold text-slate-900 truncate">
                {repo?.fullName ?? "DashingMZA/sendcms"}
              </h1>
              <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                1080×1920 · 30 fps · {formatSec(plan.totalDurationSec)} total
              </p>
            </div>
            <div className="text-xs font-medium text-slate-600 font-mono tabular-nums whitespace-nowrap shrink-0">
              {generatedCount}/{chunks.length} voice clips
            </div>
          </div>

          <div className="mt-4 w-full flex justify-center">
            <div className="relative w-full max-w-[330px] aspect-[9/16] rounded-2xl overflow-hidden bg-slate-950 border border-slate-200 shadow-sm">
              <canvas
                ref={canvasRef}
                width={1080}
                height={1920}
                className="w-full h-full block"
              />
              {(!assetsReady || repoStatus.loading) && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 text-white text-sm gap-2 px-6 text-center">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>{repoStatus.stage || "Loading repository assets..."}</span>
                </div>
              )}
            </div>
          </div>

          <div className="w-full mt-4 space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono tabular-nums text-slate-600 w-12">
                {formatSec(playheadSec)}
              </span>
              <input
                type="range"
                min={0}
                max={plan.totalDurationSec}
                step={0.033}
                value={playheadSec}
                onChange={(e) => seekTo(Number(e.target.value))}
                aria-label="Video timeline scrubber"
                className="flex-1 accent-slate-900 cursor-pointer"
              />
              <span className="text-xs font-mono tabular-nums text-slate-600 w-12 text-right">
                {formatSec(plan.totalDurationSec)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  disabled={!assetsReady}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? "Pause" : "Play"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => seekTo(0)}
                  aria-label="Restart video"
                  className="p-2 text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  aria-label={isMuted ? "Unmute audio" : "Mute audio"}
                  className="p-2 text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsLooping((l) => !l)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                  isLooping
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                Loop: {isLooping ? "On" : "Off"}
              </button>
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
              {quickJumps.map((jump) => (
                <button
                  key={jump.label}
                  type="button"
                  onClick={() => seekTo(jump.timeSec)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {jump.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right Column: Voiceover, Export, and Dynamic Script / Setup Inspector */}
        <section className="lg:col-span-7 flex flex-col gap-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Repository & Voiceover Engine
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  <span>{repo?.fullName ?? "DashingMZA/sendcms"}</span>
                  <span aria-hidden="true">·</span>
                  <span>{videoPlan.starLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{repo?.license ?? "MIT"} license</span>
                  <span aria-hidden="true">·</span>
                  <span>{videoPlan.watermarkText}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={voiceName}
                  onChange={(e) => setVoiceName(e.target.value)}
                  aria-label="Gemini TTS Voice"
                  className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => generateVoiceover(voiceName, chunks)}
                  disabled={ttsLoading || !assetsReady}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {ttsLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {ttsLoading
                      ? "Generating TTS..."
                      : generatedCount > 0
                        ? "Regenerate Voiceover"
                        : "Generate Voiceover"}
                  </span>
                </button>
              </div>
            </div>

            {ttsError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {ttsError}
              </div>
            )}

            {(exportState.busy || exportState.downloadUrl || exportState.error) && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                {exportState.busy && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-700 font-medium">
                      <span>{exportState.phase}</span>
                      <span className="font-mono tabular-nums">{exportState.progress}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-slate-900 transition-all duration-150"
                        style={{ width: `${exportState.progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {exportState.downloadUrl && (
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                    <div className="flex items-center gap-2 text-xs font-medium text-emerald-900">
                      <Film className="w-4 h-4 text-emerald-700" />
                      <span>
                        Rendered 1080×1920 30fps MP4 ready ({repo?.name ?? "repo"}-promo-1080x1920.mp4)
                      </span>
                    </div>
                    <a
                      href={exportState.downloadUrl}
                      download={`${repo?.name ?? "repo"}-promo-1080x1920.mp4`}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md whitespace-nowrap shrink-0"
                    >
                      Download MP4
                    </a>
                  </div>
                )}

                {exportState.error && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    {exportState.error}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setActiveTab("script")}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === "script"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Script & Captions ({plan.chunks.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("setup")}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === "setup"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Features & Technical Setup
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("spec")}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === "spec"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Skill Checklist
                </button>
              </div>

              {activeTab === "script" && (
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  0.36–0.45s silence between chunks
                </span>
              )}
            </div>

            {activeTab === "script" && (
              <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                {plan.chunks.map((chunk) => {
                  const isActive = activeChunk?.id === chunk.id;
                  return (
                    <div
                      key={chunk.id}
                      onClick={() => seekTo(chunk.startSec)}
                      className={`px-5 py-3 grid grid-cols-12 gap-3 items-center cursor-pointer transition-colors ${
                        isActive ? "bg-slate-100" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="col-span-3 sm:col-span-2">
                        <div className="text-xs font-mono tabular-nums font-semibold text-slate-900">
                          {formatSec(chunk.startSec)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {BEAT_LABELS[chunk.beat]}
                        </div>
                      </div>

                      <div className="col-span-5" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          value={chunk.text}
                          onChange={(e) => updateChunkField(chunk.id, "text", e.target.value)}
                          aria-label={`Caption text for ${chunk.id}`}
                          className="w-full px-2.5 py-1.5 text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-slate-400"
                        />
                      </div>

                      <div
                        className="col-span-3 sm:col-span-4"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          value={chunk.keywords.join(", ")}
                          placeholder="Navy keywords"
                          onChange={(e) =>
                            updateChunkField(chunk.id, "keywords", e.target.value)
                          }
                          aria-label={`Navy keywords for ${chunk.id}`}
                          className="w-full px-2.5 py-1.5 text-xs font-mono text-[#0A3A82] bg-white border border-slate-200 rounded-md focus:outline-none focus:border-slate-400"
                        />
                      </div>

                      <div
                        className="col-span-1 flex justify-end"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => previewSingleChunk(chunk)}
                          disabled={!chunk.wavBase64}
                          title={
                            chunk.wavBase64
                              ? "Play voiceover chunk"
                              : "Generate voiceover first"
                          }
                          className="p-1.5 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-200 disabled:opacity-35 cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === "setup" && (
              <div className="p-5 space-y-5 text-sm">
                <div>
                  <h3 className="font-bold text-slate-900 mb-2">
                    {videoPlan.featuresTitle}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {videoPlan.features.map(([title, desc]) => (
                      <div key={title} className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="font-semibold text-slate-900">{title}</div>
                        <div className="text-slate-600 mt-1">{desc}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-slate-900 mb-2">
                    {videoPlan.techStackTitle} & {videoPlan.envTitle}
                  </h3>
                  <div className="border border-slate-200 rounded-lg overflow-hidden text-xs">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                        <tr>
                          <th className="py-2 px-3 font-semibold">Layer / Config</th>
                          <th className="py-2 px-3 font-semibold">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {[...videoPlan.techStackRows, ...videoPlan.envRows].map(
                          ([layer, stack], idx) => (
                            <tr key={`${layer}-${idx}`}>
                              <td className="py-2 px-3 font-semibold text-slate-900">{layer}</td>
                              <td className="py-2 px-3 text-slate-600">{stack}</td>
                            </tr>
                          ),
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "spec" && (
              <div className="p-5 space-y-3 text-xs text-slate-700">
                {[
                  ["Canvas & Framerate", "1080×1920 vertical 9:16 at 30 fps"],
                  [
                    "Light-Mode GitHub Inset",
                    `Centered rounded browser frame with macOS traffic lights & github.com/${repo?.fullName ?? "owner/repo"} URL bar`,
                  ],
                  [
                    "Blurred Backdrop",
                    "Darkened blurred copy of the live scrolling GitHub page behind the inset window",
                  ],
                  [
                    "Captions",
                    "Heavy rounded 1-line captions inside lower inset window, no background box — white w/ black outline, navy blue (#0A3A82) w/ white outline on keywords",
                  ],
                  [
                    "Persistent Watermark Pill",
                    `Repo logo/monogram + ${videoPlan.watermarkText} in bold navy blue across every frame including the end card`,
                  ],
                  [
                    "Honest Proof & End Card",
                    `Shows verified ${videoPlan.starLabel} & ${repo?.license ?? "MIT"} license (no invented Star History chart) followed by black end card with LINK IN DESCRIPTION`,
                  ],
                  [
                    "Voiceover Pacing",
                    "2–4 word chunks with ~0.36–0.45s silence between chunks, powered by Gemini TTS (gemini-3.8-flash-lite-tts)",
                  ],
                ].map(([label, detail]) => (
                  <div
                    key={label}
                    className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4 pb-2.5 border-b border-slate-100 last:border-b-0"
                  >
                    <span className="font-semibold text-slate-900 sm:w-48 shrink-0">
                      {label}
                    </span>
                    <span className="text-slate-600">{detail}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
