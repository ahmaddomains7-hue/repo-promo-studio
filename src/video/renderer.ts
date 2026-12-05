import type { RepoMetadata, RepoVideoPlan } from "./types.ts";
import type { TimelinePlan } from "./script.ts";

export interface RendererAssets {
  logoImg: HTMLImageElement | null;
  faviconImg: HTMLImageElement | null;
  ownerImg: HTMLImageElement | null;
}

export interface CameraKeyframe {
  timeSec: number;
  cropX: number;
  cropY: number;
  cropW: number;
}

export interface PageAnchors {
  totalLogicalH: number;
  readmeTopY: number;
  featuresY: number;
  codeY: number;
  platformsY: number;
  techStackY: number;
  setupY: number;
  envY: number;
  proofY: number;
}

const CANVAS_W = 1080;
const CANVAS_H = 1920;

const PAGE_LOGICAL_W = 960;
const PAGE_SCALE = 2;

const WIN_X = 54;
const WIN_Y = 196;
const WIN_W = 972;
const WIN_H = 1424;
const WIN_RADIUS = 28;
const CHROME_H = 74;
const VIEW_H = WIN_H - CHROME_H; // 1350px

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function truncateToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 3 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function drawFolderIcon(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.fillStyle = "#54AEFF";
  ctx.beginPath();
  ctx.moveTo(x, y + 2);
  ctx.lineTo(x + 6, y + 2);
  ctx.lineTo(x + 8, y + 4.5);
  ctx.lineTo(x + 16, y + 4.5);
  ctx.lineTo(x + 16, y + 14);
  ctx.lineTo(x, y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFileIcon(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.strokeStyle = "#656D76";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.rect(x + 2, y + 1, 12, 14);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 5, y + 5.5);
  ctx.lineTo(x + 11, y + 5.5);
  ctx.moveTo(x + 5, y + 9);
  ctx.lineTo(x + 11, y + 9);
  ctx.stroke();
  ctx.restore();
}

function drawStarIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.44;
    const px = cx + Math.cos(angle) * rad;
    const py = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function formatCompactCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(n);
}

function getInitials(name: string): string {
  const parts = name.split(/[-_.\s]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "GH";
}

/**
 * Renders the complete light-mode GitHub page dynamically for ANY repository
 * and returns both the high-DPI canvas and exact section Y anchors.
 */
export function buildGitHubPageCanvas(
  repo: RepoMetadata,
  videoPlan: RepoVideoPlan,
  assets: RendererAssets,
): { canvas: HTMLCanvasElement; anchors: PageAnchors } {
  // Measure dynamic height first on a 1x probe context
  const probeCanvas = document.createElement("canvas");
  probeCanvas.width = 10;
  probeCanvas.height = 10;
  const probe = probeCanvas.getContext("2d")!;

  const readmeX = 28;
  const readmeW = 904;
  const padX = readmeX + 36;
  const contentW = readmeW - 72;

  probe.font = '800 32px "Plus Jakarta Sans", sans-serif';
  const h1Lines = wrapLines(probe, videoPlan.displayTitle, contentW);
  probe.font = '400 18.5px "Plus Jakarta Sans", sans-serif';
  const leadLines = wrapLines(probe, videoPlan.tagline, contentW);

  const displayFiles = repo.contents.slice(0, 14);
  const treeH = 44 + Math.max(4, displayFiles.length) * 38;
  const readmeY = Math.max(790, 174 + treeH + 40);

  // Estimate README height generously
  const logoHeight = assets.logoImg ? 84 : 0;
  const featuresH = 18 + (videoPlan.features.length + 1) * 48 + 46;
  const codeBoxH = 18 + (videoPlan.codeLines.length * 26 + 28) + 38;
  const platformsH = 18 + (videoPlan.platformsRows.length + 1) * 52 + 46;
  const techStackH = 18 + (videoPlan.techStackRows.length + 1) * 48 + 46;
  const setupH = 18 + (videoPlan.setupCodeLines.length * 25 + 26) + 34;
  const envH = 16 + (videoPlan.envRows.length + 1) * 44 + 44;
  const proofH = 178 + 60;

  const estimatedReadmeH =
    86 +
    logoHeight +
    h1Lines.length * 42 +
    28 +
    leadLines.length * 28 +
    12 +
    56 +
    40 +
    featuresH +
    40 +
    codeBoxH +
    40 +
    platformsH +
    40 +
    techStackH +
    40 +
    setupH +
    40 +
    envH +
    proofH;

  const totalLogicalH = Math.max(3600, readmeY + estimatedReadmeH + 80);

  const canvas = document.createElement("canvas");
  canvas.width = PAGE_LOGICAL_W * PAGE_SCALE;
  canvas.height = totalLogicalH * PAGE_SCALE;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(PAGE_SCALE, PAGE_SCALE);

  // Page base background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, PAGE_LOGICAL_W, totalLogicalH);

  // ── 1. GitHub Top Nav Bar (y: 0..108) ───────────────────────────────────
  ctx.fillStyle = "#F6F8FA";
  ctx.fillRect(0, 0, PAGE_LOGICAL_W, 108);
  ctx.strokeStyle = "#D0D7DE";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 108);
  ctx.lineTo(PAGE_LOGICAL_W, 108);
  ctx.stroke();

  // GitHub mark
  ctx.fillStyle = "#1F2328";
  ctx.beginPath();
  ctx.arc(38, 34, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#F6F8FA";
  ctx.beginPath();
  ctx.arc(38, 36, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1F2328";
  ctx.beginPath();
  ctx.arc(35.5, 34, 1.5, 0, Math.PI * 2);
  ctx.arc(40.5, 34, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Owner / Repo breadcrumb
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#0969DA";
  ctx.fillText(repo.owner, 64, 40);
  const ownerW = ctx.measureText(repo.owner).width;
  ctx.fillStyle = "#656D76";
  ctx.fillText("/", 64 + ownerW + 6, 40);
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#0969DA";
  const maxRepoNameW = 330;
  const shortRepoName = truncateToWidth(ctx, repo.name, maxRepoNameW);
  ctx.fillText(shortRepoName, 64 + ownerW + 18, 40);
  const repoW = ctx.measureText(shortRepoName).width;

  const pubX = 64 + ownerW + 28 + repoW;
  roundRectPath(ctx, pubX, 23, 56, 22, 11);
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#656D76";
  ctx.fillText("Public", pubX + 12, 38);

  const actions = [
    { label: "Watch", count: formatCompactCount(repo.watchers), x: 645, w: 94 },
    { label: "Fork", count: formatCompactCount(repo.forks), x: 747, w: 84 },
    { label: "Star", count: formatCompactCount(repo.stars), x: 839, w: 96, star: true },
  ];
  for (const act of actions) {
    roundRectPath(ctx, act.x, 20, act.w, 28, 6);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#D0D7DE";
    ctx.stroke();
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#1F2328";
    if (act.star) {
      drawStarIcon(ctx, act.x + 16, 34, 6, "#EAC54F");
      ctx.fillText(act.label, act.x + 26, 38);
    } else {
      ctx.fillText(act.label, act.x + 12, 38);
    }
    ctx.fillStyle = "#656D76";
    ctx.textAlign = "right";
    ctx.fillText(act.count, act.x + act.w - 10, 38);
    ctx.textAlign = "left";
  }

  const tabs = ["<> Code", "Issues", "Pull requests", "Actions", "Security", "Insights"];
  let tabX = 28;
  for (let i = 0; i < tabs.length; i++) {
    ctx.font =
      i === 0
        ? '600 14px "Plus Jakarta Sans", sans-serif'
        : '500 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = i === 0 ? "#1F2328" : "#656D76";
    ctx.fillText(tabs[i], tabX, 86);
    const tw = ctx.measureText(tabs[i]).width;
    if (i === 0) {
      ctx.fillStyle = "#FD8C73";
      ctx.fillRect(tabX - 4, 105, tw + 8, 3);
    }
    tabX += tw + 28;
  }

  // ── 2. Repo Root: File List + About Sidebar ─────────────────────────────
  const leftX = 28;
  const leftW = 594;
  const sideX = 648;
  const sideW = 284;

  roundRectPath(ctx, leftX, 128, 96, 32, 6);
  ctx.fillStyle = "#F6F8FA";
  ctx.fill();
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();
  ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("main ▾", leftX + 20, 149);

  roundRectPath(ctx, leftX + leftW - 92, 128, 92, 32, 6);
  ctx.fillStyle = "#1F883D";
  ctx.fill();
  ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText("<> Code", leftX + leftW - 76, 149);

  roundRectPath(ctx, leftX, 174, leftW, treeH, 8);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();

  ctx.save();
  roundRectPath(ctx, leftX, 174, leftW, 44, 8);
  ctx.clip();
  ctx.fillStyle = "#F6F8FA";
  ctx.fillRect(leftX, 174, leftW, 44);
  ctx.restore();

  if (assets.ownerImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(leftX + 22, 196, 10, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(assets.ownerImg, leftX + 12, 186, 20, 20);
    ctx.restore();
  }
  ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText(repo.owner, leftX + 40, 200);
  const ownerChipW = ctx.measureText(repo.owner).width;
  ctx.font = '400 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#656D76";
  ctx.fillText(
    truncateToWidth(ctx, repo.latestCommit.message, leftW - ownerChipW - 140),
    leftX + 52 + ownerChipW,
    200,
  );
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.textAlign = "right";
  ctx.fillText(repo.latestCommit.sha, leftX + leftW - 14, 200);
  ctx.textAlign = "left";

  for (let i = 0; i < displayFiles.length; i++) {
    const item = displayFiles[i];
    const ry = 174 + 44 + i * 38;
    ctx.strokeStyle = "#EAECEF";
    ctx.beginPath();
    ctx.moveTo(leftX, ry);
    ctx.lineTo(leftX + leftW, ry);
    ctx.stroke();

    if (item.type === "dir") drawFolderIcon(ctx, leftX + 14, ry + 11);
    else drawFileIcon(ctx, leftX + 14, ry + 11);

    ctx.font = '500 13.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#1F2328";
    ctx.fillText(truncateToWidth(ctx, item.name, 160), leftX + 40, ry + 24);

    ctx.font = '400 12.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#656D76";
    ctx.fillText(
      item.type === "dir" ? `${item.name} module` : `${item.name}`,
      leftX + 215,
      ry + 24,
    );

    ctx.textAlign = "right";
    ctx.fillText(repo.checkedAt, leftX + leftW - 14, ry + 24);
    ctx.textAlign = "left";
  }

  // Right About Sidebar
  ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("About", sideX, 148);

  ctx.font = '400 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  const aboutLines = wrapLines(ctx, repo.description, sideW);
  aboutLines.slice(0, 6).forEach((line, idx) => {
    ctx.fillText(line, sideX, 178 + idx * 21);
  });

  let sideY = 178 + Math.min(6, aboutLines.length) * 21 + 16;
  ctx.font = '600 13.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#0969DA";
  ctx.fillText(truncateToWidth(ctx, videoPlan.watermarkText, sideW), sideX, sideY);
  sideY += 26;

  let tx = sideX;
  for (const topic of repo.topics.slice(0, 6)) {
    ctx.font = '600 11.5px "Plus Jakarta Sans", sans-serif';
    const tw = ctx.measureText(topic).width + 18;
    if (tx + tw > sideX + sideW) {
      tx = sideX;
      sideY += 28;
    }
    roundRectPath(ctx, tx, sideY, tw, 22, 11);
    ctx.fillStyle = "#DDF4FF";
    ctx.fill();
    ctx.fillStyle = "#0969DA";
    ctx.fillText(topic, tx + 9, sideY + 15);
    tx += tw + 6;
  }

  sideY += 48;
  ctx.font = '500 13.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#656D76";
  ctx.fillText(`${repo.license} license`, sideX, sideY);
  sideY += 26;
  drawStarIcon(ctx, sideX + 7, sideY - 4, 6.5, "#656D76");
  ctx.fillText(videoPlan.starLabel, sideX + 20, sideY);
  sideY += 26;
  ctx.fillText(`${formatCompactCount(repo.forks)} forks`, sideX, sideY);

  sideY += 38;
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("Languages", sideX, sideY);
  sideY += 16;

  const langEntries = Object.entries(repo.languages);
  const totalBytes = langEntries.reduce((a, [, b]) => a + b, 0) || 1;
  const langColors: Record<string, string> = {
    TypeScript: "#3178C6",
    JavaScript: "#F1E05A",
    Python: "#3572A5",
    Rust: "#DEA584",
    Go: "#00ADD8",
    CSS: "#563D7C",
    HTML: "#E34C26",
    Shell: "#89E051",
  };
  let barX = sideX;
  roundRectPath(ctx, sideX, sideY, sideW, 9, 4.5);
  ctx.save();
  ctx.clip();
  if (langEntries.length === 0) {
    ctx.fillStyle = "#8B949E";
    ctx.fillRect(sideX, sideY, sideW, 9);
  } else {
    for (const [lang, bytes] of langEntries.slice(0, 6)) {
      const segW = Math.max(4, (bytes / totalBytes) * sideW);
      ctx.fillStyle = langColors[lang] || "#8B949E";
      ctx.fillRect(barX, sideY, segW, 9);
      barX += segW;
    }
  }
  ctx.restore();

  sideY += 28;
  for (const [lang, bytes] of langEntries.slice(0, 4)) {
    const pct = ((bytes / totalBytes) * 100).toFixed(1);
    ctx.fillStyle = langColors[lang] || "#8B949E";
    ctx.beginPath();
    ctx.arc(sideX + 5, sideY - 4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 12.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#1F2328";
    ctx.fillText(lang, sideX + 16, sideY);
    ctx.font = '400 12.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#656D76";
    ctx.fillText(`${pct}%`, sideX + 124, sideY);
    sideY += 21;
  }

  // ── 3. README.md Container ──────────────────────────────────────────────
  const readmeBoxH = totalLogicalH - readmeY - 40;
  roundRectPath(ctx, readmeX, readmeY, readmeW, readmeBoxH, 10);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#D0D7DE";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = "#F6F8FA";
  ctx.fillRect(readmeX + 1, readmeY + 1, readmeW - 2, 46);
  ctx.strokeStyle = "#D0D7DE";
  ctx.beginPath();
  ctx.moveTo(readmeX, readmeY + 47);
  ctx.lineTo(readmeX + readmeW, readmeY + 47);
  ctx.stroke();
  ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("README.md", readmeX + 24, readmeY + 29);
  ctx.fillStyle = "#656D76";
  ctx.fillText(`${repo.license} license`, readmeX + 132, readmeY + 29);

  let cy = readmeY + 86;

  // Optional Real Repo Logo
  if (assets.logoImg && assets.logoImg.width > 0 && assets.logoImg.height > 0) {
    const ratio = assets.logoImg.width / assets.logoImg.height;
    let targetH = 62;
    let targetW = targetH * ratio;
    if (targetW > 360) {
      targetW = 360;
      targetH = targetW / ratio;
    }
    ctx.drawImage(assets.logoImg, padX, cy, targetW, targetH);
    cy += targetH + 22;
  }

  // H1 Title
  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  for (const line of h1Lines) {
    ctx.fillText(line, padX, cy + 28);
    cy += 42;
  }
  ctx.strokeStyle = "#EAECEF";
  ctx.beginPath();
  ctx.moveTo(padX, cy + 6);
  ctx.lineTo(padX + contentW, cy + 6);
  ctx.stroke();
  cy += 28;

  // Tagline paragraph
  ctx.font = '400 18.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  for (const line of leadLines) {
    ctx.fillText(line, padX, cy);
    cy += 28;
  }
  cy += 12;

  // Badges
  let bx = padX;
  for (const b of videoPlan.badges.slice(0, 4)) {
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    const lw = ctx.measureText(b.label).width + 18;
    const vw = ctx.measureText(b.value).width + 18;
    roundRectPath(ctx, bx, cy, lw + vw, 26, 4);
    ctx.fillStyle = "#555555";
    ctx.fill();
    ctx.fillStyle = b.color || "#007EC6";
    ctx.fillRect(bx + lw, cy, vw, 26);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(b.label, bx + 9, cy + 17);
    ctx.fillText(b.value, bx + lw + 9, cy + 17);
    bx += lw + vw + 10;
  }
  cy += 56;

  // ── Key Features Table ──────────────────────────────────────────────────
  const featuresY = cy;
  ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText(videoPlan.featuresTitle, padX, cy);
  cy += 18;

  const fRowH = 48;
  roundRectPath(ctx, padX, cy, contentW, (videoPlan.features.length + 1) * fRowH, 6);
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();

  ctx.fillStyle = "#F6F8FA";
  ctx.fillRect(padX + 1, cy + 1, contentW - 2, fRowH);
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("Capability", padX + 18, cy + 30);
  ctx.fillText("Built-in Details", padX + 230, cy + 30);

  for (let i = 0; i < videoPlan.features.length; i++) {
    const ry = cy + (i + 1) * fRowH;
    ctx.fillStyle = i % 2 === 1 ? "#F6F8FA" : "#FFFFFF";
    ctx.fillRect(padX + 1, ry, contentW - 2, fRowH);
    ctx.strokeStyle = "#D0D7DE";
    ctx.beginPath();
    ctx.moveTo(padX, ry);
    ctx.lineTo(padX + contentW, ry);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(padX + 214, ry);
    ctx.lineTo(padX + 214, ry + fRowH);
    ctx.stroke();

    ctx.font = '700 15.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#0969DA";
    ctx.fillText(truncateToWidth(ctx, videoPlan.features[i][0], 186), padX + 18, ry + 30);

    ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#1F2328";
    ctx.fillText(truncateToWidth(ctx, videoPlan.features[i][1], contentW - 246), padX + 230, ry + 30);
  }
  cy += (videoPlan.features.length + 1) * fRowH + 46;

  // ── Code Snippet ────────────────────────────────────────────────────────
  const codeY = cy;
  ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText(videoPlan.codeSnippetTitle, padX, cy);
  cy += 18;

  const actualCodeBoxH = videoPlan.codeLines.length * 26 + 28;
  roundRectPath(ctx, padX, cy, contentW, actualCodeBoxH, 8);
  ctx.fillStyle = "#F6F8FA";
  ctx.fill();
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();

  ctx.font = '500 14.5px "JetBrains Mono", monospace';
  for (let i = 0; i < videoPlan.codeLines.length; i++) {
    ctx.fillStyle = i < 2 ? "#0550AE" : "#1F2328";
    ctx.fillText(
      truncateToWidth(ctx, videoPlan.codeLines[i], contentW - 40),
      padX + 20,
      cy + 30 + i * 26,
    );
  }
  cy += actualCodeBoxH + 38;

  // ── Supported Platforms / Works-With Table ──────────────────────────────
  const platformsY = cy;
  ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText(videoPlan.platformsTitle, padX, cy);
  cy += 18;

  const pRowH = 52;
  roundRectPath(ctx, padX, cy, contentW, (videoPlan.platformsRows.length + 1) * pRowH, 6);
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();
  ctx.fillStyle = "#F6F8FA";
  ctx.fillRect(padX + 1, cy + 1, contentW - 2, pRowH);

  ctx.font = '700 15.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText(videoPlan.platformsHeaders[0], padX + 18, cy + 32);
  ctx.fillText(videoPlan.platformsHeaders[1], padX + 190, cy + 32);
  ctx.fillText(videoPlan.platformsHeaders[2], padX + 430, cy + 32);
  ctx.fillText(videoPlan.platformsHeaders[3], padX + 665, cy + 32);

  for (let i = 0; i < videoPlan.platformsRows.length; i++) {
    const row = videoPlan.platformsRows[i];
    const ry = cy + (i + 1) * pRowH;
    ctx.fillStyle = i % 2 === 1 ? "#F6F8FA" : "#FFFFFF";
    ctx.fillRect(padX + 1, ry, contentW - 2, pRowH);
    ctx.strokeStyle = "#D0D7DE";
    ctx.beginPath();
    ctx.moveTo(padX, ry);
    ctx.lineTo(padX + contentW, ry);
    ctx.stroke();

    ctx.font = '700 16.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#0969DA";
    ctx.fillText(truncateToWidth(ctx, row[0], 162), padX + 18, ry + 32);

    ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#1F2328";
    ctx.fillText(truncateToWidth(ctx, row[1], 228), padX + 190, ry + 32);

    ctx.font = '500 14px "JetBrains Mono", monospace';
    ctx.fillStyle = "#656D76";
    ctx.fillText(truncateToWidth(ctx, row[2], 222), padX + 430, ry + 32);

    ctx.font = '600 14.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#1A7F37";
    ctx.fillText(truncateToWidth(ctx, row[3], contentW - 680), padX + 665, ry + 32);
  }
  cy += (videoPlan.platformsRows.length + 1) * pRowH + 46;

  // ── Tech Stack Table ────────────────────────────────────────────────────
  const techStackY = cy;
  ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText(videoPlan.techStackTitle, padX, cy);
  cy += 18;

  const tRowH = 48;
  roundRectPath(ctx, padX, cy, contentW, (videoPlan.techStackRows.length + 1) * tRowH, 6);
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();
  ctx.fillStyle = "#F6F8FA";
  ctx.fillRect(padX + 1, cy + 1, contentW - 2, tRowH);
  ctx.font = '700 15.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("Layer", padX + 18, cy + 30);
  ctx.fillText("Technology", padX + 220, cy + 30);

  for (let i = 0; i < videoPlan.techStackRows.length; i++) {
    const ry = cy + (i + 1) * tRowH;
    ctx.fillStyle = i % 2 === 1 ? "#F6F8FA" : "#FFFFFF";
    ctx.fillRect(padX + 1, ry, contentW - 2, tRowH);
    ctx.strokeStyle = "#D0D7DE";
    ctx.beginPath();
    ctx.moveTo(padX, ry);
    ctx.lineTo(padX + contentW, ry);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(padX + 200, ry);
    ctx.lineTo(padX + 200, ry + tRowH);
    ctx.stroke();

    ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#1F2328";
    ctx.fillText(truncateToWidth(ctx, videoPlan.techStackRows[i][0], 172), padX + 18, ry + 30);

    ctx.font = '500 15.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#0969DA";
    ctx.fillText(truncateToWidth(ctx, videoPlan.techStackRows[i][1], contentW - 236), padX + 220, ry + 30);
  }
  cy += (videoPlan.techStackRows.length + 1) * tRowH + 46;

  // ── Quick Start & Technical Setup ───────────────────────────────────────
  const setupY = cy;
  ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText(videoPlan.setupTitle, padX, cy);
  cy += 18;

  const qBoxH = videoPlan.setupCodeLines.length * 25 + 26;
  roundRectPath(ctx, padX, cy, contentW, qBoxH, 8);
  ctx.fillStyle = "#F6F8FA";
  ctx.fill();
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();
  ctx.font = '500 14.5px "JetBrains Mono", monospace';
  for (let i = 0; i < videoPlan.setupCodeLines.length; i++) {
    const line = videoPlan.setupCodeLines[i];
    ctx.fillStyle = line.trim().startsWith("#") ? "#656D76" : "#1F2328";
    ctx.fillText(truncateToWidth(ctx, line, contentW - 40), padX + 20, cy + 28 + i * 25);
  }
  cy += qBoxH + 34;

  // ── Environment & Configuration Table ───────────────────────────────────
  const envY = cy;
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText(videoPlan.envTitle, padX, cy);
  cy += 16;

  const eRowH = 44;
  roundRectPath(ctx, padX, cy, contentW, (videoPlan.envRows.length + 1) * eRowH, 6);
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();
  ctx.fillStyle = "#F6F8FA";
  ctx.fillRect(padX + 1, cy + 1, contentW - 2, eRowH);
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("Variable / Target", padX + 18, cy + 28);
  ctx.fillText("Configuration", padX + 268, cy + 28);

  for (let i = 0; i < videoPlan.envRows.length; i++) {
    const ry = cy + (i + 1) * eRowH;
    ctx.fillStyle = i % 2 === 1 ? "#F6F8FA" : "#FFFFFF";
    ctx.fillRect(padX + 1, ry, contentW - 2, eRowH);
    ctx.strokeStyle = "#D0D7DE";
    ctx.beginPath();
    ctx.moveTo(padX, ry);
    ctx.lineTo(padX + contentW, ry);
    ctx.stroke();

    ctx.font = '600 14.5px "JetBrains Mono", monospace';
    ctx.fillStyle = "#0550AE";
    ctx.fillText(truncateToWidth(ctx, videoPlan.envRows[i][0], 238), padX + 18, ry + 28);

    ctx.font = '500 14.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#1F2328";
    ctx.fillText(truncateToWidth(ctx, videoPlan.envRows[i][1], contentW - 284), padX + 268, ry + 28);
  }
  cy += (videoPlan.envRows.length + 1) * eRowH + 44;

  // ── Honest Proof & License Card ─────────────────────────────────────────
  const proofY = cy;
  roundRectPath(ctx, padX, cy, contentW, 178, 12);
  ctx.fillStyle = "#F6F8FA";
  ctx.fill();
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();

  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText(`${repo.owner} / ${repo.name}`, padX + 26, cy + 44);

  drawStarIcon(ctx, padX + 36, cy + 84, 10, "#EAC54F");
  ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText(`${videoPlan.starLabel} · ${repo.license} License`, padX + 56, cy + 91);

  ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#0969DA";
  ctx.fillText(
    truncateToWidth(
      ctx,
      `${repo.homepage || `https://github.com/${repo.fullName}`}   ·   Checked ${repo.checkedAt}`,
      contentW - 52,
    ),
    padX + 26,
    cy + 130,
  );

  ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1A7F37";
  ctx.fillText(
    truncateToWidth(ctx, `Free & Open Source · ${repo.fullName}`, contentW - 52),
    padX + 26,
    cy + 158,
  );

  return {
    canvas,
    anchors: {
      totalLogicalH,
      readmeTopY: readmeY,
      featuresY,
      codeY,
      platformsY,
      techStackY,
      setupY,
      envY,
      proofY,
    },
  };
}

/**
 * Builds monotonically scrolling & zooming keyframes dynamically from measured section anchors.
 */
export function buildMonotonicCameraKeyframes(
  plan: TimelinePlan,
  anchors: PageAnchors,
): CameraKeyframe[] {
  const findBeat = (beat: string, fallbackRatio: number) => {
    const found = plan.chunks.find((c) => c.beat === beat);
    return found ? found.startSec : plan.endCardStartSec * fallbackRatio;
  };

  const tName = findBeat("name", 0.18);
  const tPlatforms = findBeat("platforms", 0.30);
  const tDiff = findBeat("differentiator", 0.46);
  const tTech = findBeat("tech-setup", 0.58);
  const tFeatures = findBeat("features", 0.70);
  const tProof = findBeat("proof", 0.84);
  const tEnd = Math.max(0.1, plan.endCardStartSec - 0.25);

  const maxCropY = Math.max(0, anchors.totalLogicalH - 740 * (VIEW_H / WIN_W));
  const clampY = (y: number) => Math.max(0, Math.min(maxCropY, y));

  const raw: CameraKeyframe[] = [
    { timeSec: 0.0, cropX: 0, cropY: 0, cropW: 960 },
    {
      timeSec: Math.max(0.5, tName * 0.52),
      cropX: 16,
      cropY: clampY(anchors.readmeTopY - 330),
      cropW: 860,
    },
    { timeSec: tName, cropX: 38, cropY: clampY(anchors.readmeTopY + 10), cropW: 720 },
    { timeSec: tPlatforms, cropX: 38, cropY: clampY(anchors.featuresY - 40), cropW: 720 },
    { timeSec: tDiff, cropX: 38, cropY: clampY(anchors.platformsY - 90), cropW: 735 },
    { timeSec: tTech, cropX: 38, cropY: clampY(anchors.techStackY - 50), cropW: 730 },
    { timeSec: tFeatures, cropX: 38, cropY: clampY(anchors.setupY - 60), cropW: 730 },
    { timeSec: tProof, cropX: 38, cropY: clampY(anchors.envY - 60), cropW: 740 },
    { timeSec: tEnd, cropX: 38, cropY: clampY(anchors.proofY - 420), cropW: 740 },
  ];

  // Enforce strict monotonic time and monotonic downward cropY
  for (let i = 1; i < raw.length; i++) {
    raw[i].timeSec = Math.max(raw[i - 1].timeSec + 0.05, raw[i].timeSec);
    raw[i].cropY = Math.max(raw[i - 1].cropY, raw[i].cropY);
  }
  return raw;
}

function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function sampleCamera(keyframes: CameraKeyframe[], timeSec: number) {
  if (timeSec <= keyframes[0].timeSec) return keyframes[0];
  const last = keyframes[keyframes.length - 1];
  if (timeSec >= last.timeSec) return last;

  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    if (timeSec >= a.timeSec && timeSec <= b.timeSec) {
      const span = Math.max(0.001, b.timeSec - a.timeSec);
      const t = easeInOutCubic((timeSec - a.timeSec) / span);
      return {
        timeSec,
        cropX: a.cropX + (b.cropX - a.cropX) * t,
        cropY: a.cropY + (b.cropY - a.cropY) * t,
        cropW: a.cropW + (b.cropW - a.cropW) * t,
      };
    }
  }
  return last;
}

function drawCaptionLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  keywords: string[],
  centerY: number,
) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return;

  const keywordSet = new Set(keywords.map((k) => k.toLowerCase()));
  const maxLineWidth = 840;

  let fontSize = 74;
  const fontFamily = '"Fredoka", "Nunito", "Plus Jakarta Sans", sans-serif';

  const measureWords = (size: number) => {
    ctx.font = `900 ${size}px ${fontFamily}`;
    const spaceW = ctx.measureText(" ").width * 0.92;
    const widths = words.map((w) => ctx.measureText(w).width);
    const totalW = widths.reduce((sum, w) => sum + w, 0) + spaceW * Math.max(0, words.length - 1);
    return { spaceW, widths, totalW };
  };

  let metrics = measureWords(fontSize);
  while (metrics.totalW > maxLineWidth && fontSize > 40) {
    fontSize -= 2;
    metrics = measureWords(fontSize);
  }

  ctx.save();
  ctx.font = `900 ${fontSize}px ${fontFamily}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.miterLimit = 2;

  let cursorX = CANVAS_W / 2 - metrics.totalW / 2;
  const strokeW = Math.max(10, Math.round(fontSize * 0.22));

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const clean = word.toLowerCase();
    const stripPunct = clean.replace(/[.,!?;:]+$/, "");
    const isKeyword = keywordSet.has(clean) || keywordSet.has(stripPunct);

    const fillStyle = isKeyword ? "#0A3A82" : "#FFFFFF";
    const strokeStyle = isKeyword ? "#FFFFFF" : "#000000";

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.lineWidth = strokeW;
    ctx.strokeStyle = strokeStyle;
    ctx.strokeText(word, cursorX, centerY);
    ctx.restore();

    ctx.fillStyle = fillStyle;
    ctx.fillText(word, cursorX, centerY);

    cursorX += metrics.widths[i] + metrics.spaceW;
  }

  ctx.restore();
}

function drawWatermarkPill(
  ctx: CanvasRenderingContext2D,
  watermarkText: string,
  repoName: string,
  faviconImg: HTMLImageElement | null,
) {
  ctx.save();
  let fontSize = 34;
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  while (ctx.measureText(watermarkText).width > 740 && fontSize > 22) {
    fontSize -= 2;
    ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  }
  const textW = ctx.measureText(watermarkText).width;
  const iconSize = 54;
  const gap = 16;
  const padX = 28;
  const pillW = padX * 2 + iconSize + gap + textW;
  const pillH = 88;
  const pillX = (CANVAS_W - pillW) / 2;
  const pillY = 1720;

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.25)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  roundRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fillStyle = "#F8FAFC";
  ctx.fill();
  ctx.restore();

  roundRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
  ctx.lineWidth = 2;
  ctx.stroke();

  const iconX = pillX + padX;
  const iconY = pillY + (pillH - iconSize) / 2;
  if (faviconImg && faviconImg.width > 0) {
    ctx.save();
    roundRectPath(ctx, iconX, iconY, iconSize, iconSize, 12);
    ctx.clip();
    ctx.drawImage(faviconImg, iconX, iconY, iconSize, iconSize);
    ctx.restore();
  } else {
    roundRectPath(ctx, iconX, iconY, iconSize, iconSize, 12);
    ctx.fillStyle = "#0A3A82";
    ctx.fill();
    ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#FFFFFF";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(getInitials(repoName), iconX + iconSize / 2, iconY + iconSize / 2 + 1);
  }

  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = "#0A3A82";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(watermarkText, iconX + iconSize + gap, pillY + pillH / 2 + 1);
  ctx.restore();
}

function drawEndCard(
  ctx: CanvasRenderingContext2D,
  repo: RepoMetadata,
  videoPlan: RepoVideoPlan,
  faviconImg: HTMLImageElement | null,
) {
  ctx.fillStyle = "#050505";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // 1. Small green uppercase letter-spaced label: "OPEN SOURCE"
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#22C55E";
  ctx.letterSpacing = "6px";
  ctx.fillText("OPEN SOURCE", CANVAS_W / 2, 690);
  ctx.letterSpacing = "0px";

  // 2. Owner name in light grey, followed by "/"
  ctx.font = '500 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#A1A1AA";
  ctx.fillText(`${repo.owner}/`, CANVAS_W / 2, 775);

  // 3. Repo name, very large bold white (auto-fit width inside 940px)
  let nameFontSize = 124;
  ctx.font = `900 ${nameFontSize}px "Plus Jakarta Sans", sans-serif`;
  while (ctx.measureText(repo.name).width > 940 && nameFontSize > 56) {
    nameFontSize -= 4;
    ctx.font = `900 ${nameFontSize}px "Plus Jakarta Sans", sans-serif`;
  }
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(repo.name, CANVAS_W / 2, 882);

  // 4. Yellow star + honest star count
  const starText = videoPlan.starLabel;
  ctx.font = '700 46px "Plus Jakarta Sans", sans-serif';
  const starTextW = ctx.measureText(starText).width;
  const totalStarW = 46 + 14 + starTextW;
  const starStartX = CANVAS_W / 2 - totalStarW / 2;
  drawStarIcon(ctx, starStartX + 20, 988, 20, "#FACC15");
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "left";
  ctx.fillText(starText, starStartX + 52, 991);

  // 5. White uppercase letter-spaced line: "FREE & OPEN SOURCE"
  ctx.textAlign = "center";
  ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#E4E4E7";
  ctx.letterSpacing = "4px";
  ctx.fillText("FREE & OPEN SOURCE", CANVAS_W / 2, 1082);
  ctx.letterSpacing = "0px";

  // 6. White rounded button with black text: "LINK IN DESCRIPTION"
  const btnW = 540;
  const btnH = 88;
  const btnX = (CANVAS_W - btnW) / 2;
  const btnY = 1170;
  roundRectPath(ctx, btnX, btnY, btnW, btnH, btnH / 2);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();

  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#09090B";
  ctx.letterSpacing = "2px";
  ctx.fillText("LINK IN DESCRIPTION", CANVAS_W / 2, btnY + btnH / 2 + 2);
  ctx.letterSpacing = "0px";

  ctx.restore();

  drawWatermarkPill(ctx, videoPlan.watermarkText, repo.name, faviconImg);
}

/**
 * Deterministic 1080x1920 frame renderer for live playback and 30fps MP4 export.
 */
export function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  pageCanvas: HTMLCanvasElement,
  blurScratchCanvas: HTMLCanvasElement,
  totalLogicalH: number,
  repo: RepoMetadata,
  videoPlan: RepoVideoPlan,
  assets: RendererAssets,
  plan: TimelinePlan,
  keyframes: CameraKeyframe[],
  timeSec: number,
) {
  if (timeSec >= plan.endCardStartSec) {
    drawEndCard(ctx, repo, videoPlan, assets.faviconImg);
    return;
  }

  const cam = sampleCamera(keyframes, timeSec);
  const cropW = cam.cropW;
  const cropH = cropW * (VIEW_H / WIN_W);
  const maxCropY = Math.max(0, totalLogicalH - cropH);
  const cropX = Math.max(0, Math.min(PAGE_LOGICAL_W - cropW, cam.cropX));
  const cropY = Math.max(0, Math.min(maxCropY, cam.cropY));

  const sx = cropX * PAGE_SCALE;
  const sy = cropY * PAGE_SCALE;
  const sw = cropW * PAGE_SCALE;
  const sh = cropH * PAGE_SCALE;

  // 1. Blurred, darkened grey copy of the same scrolling page behind the window
  const blurCtx = blurScratchCanvas.getContext("2d")!;
  blurCtx.clearRect(0, 0, blurScratchCanvas.width, blurScratchCanvas.height);
  blurCtx.drawImage(
    pageCanvas,
    sx,
    sy,
    sw,
    sh,
    0,
    0,
    blurScratchCanvas.width,
    blurScratchCanvas.height,
  );

  ctx.save();
  ctx.fillStyle = "#CBD5E1";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  try {
    ctx.filter = "blur(24px) brightness(0.76) saturate(0.75)";
  } catch {
    // Fallback if filter unsupported
  }
  ctx.drawImage(blurScratchCanvas, -40, -40, CANVAS_W + 80, CANVAS_H + 80);
  ctx.restore();

  ctx.fillStyle = "rgba(15, 23, 42, 0.18)";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // 2. Inset Browser Window shadow & frame
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.30)";
  ctx.shadowBlur = 54;
  ctx.shadowOffsetY = 18;
  roundRectPath(ctx, WIN_X, WIN_Y, WIN_W, WIN_H, WIN_RADIUS);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, WIN_X, WIN_Y, WIN_W, WIN_H, WIN_RADIUS);
  ctx.clip();

  // Browser Top Bar
  ctx.fillStyle = "#F6F8FA";
  ctx.fillRect(WIN_X, WIN_Y, WIN_W, CHROME_H);
  ctx.strokeStyle = "#E5E7EB";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(WIN_X, WIN_Y + CHROME_H);
  ctx.lineTo(WIN_X + WIN_W, WIN_Y + CHROME_H);
  ctx.stroke();

  const dotColors = ["#FF5F56", "#FFBD2E", "#27C93F"];
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(WIN_X + 38 + i * 28, WIN_Y + CHROME_H / 2, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = dotColors[i];
    ctx.fill();
  }

  const barX = WIN_X + 148;
  const barW = WIN_W - 188;
  const barH = 44;
  const barY = WIN_Y + (CHROME_H - barH) / 2;
  roundRectPath(ctx, barX, barY, barW, barH, 12);
  ctx.fillStyle = "#EAEEF2";
  ctx.fill();

  const urlText = `github.com/${repo.fullName}`;
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillText(truncateToWidth(ctx, urlText, barW - 40), barX + barW / 2, barY + barH / 2 + 1);
  ctx.textAlign = "left";

  ctx.drawImage(pageCanvas, sx, sy, sw, sh, WIN_X, WIN_Y + CHROME_H, WIN_W, VIEW_H);

  // 3. Captions inside lower part of inset window
  const activeChunk = plan.chunks.find(
    (c) => c.showCaption && timeSec >= c.startSec && timeSec < c.endSec,
  );
  if (activeChunk) {
    drawCaptionLine(ctx, activeChunk.text, activeChunk.keywords, WIN_Y + WIN_H - 175);
  }

  ctx.restore();

  roundRectPath(ctx, WIN_X, WIN_Y, WIN_W, WIN_H, WIN_RADIUS);
  ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // 4. Persistent Watermark Pill below inset window
  drawWatermarkPill(ctx, videoPlan.watermarkText, repo.name, assets.faviconImg);
}
