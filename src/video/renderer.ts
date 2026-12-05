import type { RepoMetadata } from "../../server.ts";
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

const CANVAS_W = 1080;
const CANVAS_H = 1920;

// Virtual GitHub page dimensions in logical coordinates (drawn at 2x = 1920x7840)
const PAGE_LOGICAL_W = 960;
const PAGE_LOGICAL_H = 3920;
const PAGE_SCALE = 2;

const WIN_X = 54;
const WIN_Y = 196;
const WIN_W = 972;
const WIN_H = 1424;
const WIN_RADIUS = 28;
const CHROME_H = 74;
const VIEW_H = WIN_H - CHROME_H; // 1350px -> aspect = 972 / 1350 = 0.72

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
  const words = text.split(/\s+/);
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

/**
 * Renders the complete light-mode GitHub page onto a high-DPI offscreen canvas
 * so smooth camera pans & zooms stay razor-sharp at 1080x1920.
 */
export function buildGitHubPageCanvas(
  repo: RepoMetadata,
  assets: RendererAssets,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_LOGICAL_W * PAGE_SCALE;
  canvas.height = PAGE_LOGICAL_H * PAGE_SCALE;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(PAGE_SCALE, PAGE_SCALE);

  // Page base background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, PAGE_LOGICAL_W, PAGE_LOGICAL_H);

  // ── 1. GitHub Top Nav Bar (y: 0..108) ───────────────────────────────────
  ctx.fillStyle = "#F6F8FA";
  ctx.fillRect(0, 0, PAGE_LOGICAL_W, 108);
  ctx.strokeStyle = "#D0D7DE";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 108);
  ctx.lineTo(PAGE_LOGICAL_W, 108);
  ctx.stroke();

  // GitHub mark circle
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
  ctx.fillText(repo.name, 64 + ownerW + 18, 40);
  const repoW = ctx.measureText(repo.name).width;

  // Public label
  const pubX = 64 + ownerW + 28 + repoW;
  roundRectPath(ctx, pubX, 23, 56, 22, 11);
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#656D76";
  ctx.fillText("Public", pubX + 12, 38);

  // Action buttons on right (Watch / Fork / Star)
  const actions = [
    { label: "Watch", count: String(repo.watchers), x: 645, w: 94 },
    { label: "Fork", count: String(repo.forks), x: 747, w: 84 },
    { label: "Star", count: String(repo.stars), x: 839, w: 96, star: true },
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
    ctx.fillText(act.count, act.x + act.w - 22, 38);
  }

  // Tabs row
  const tabs = ["<> Code", "Issues", "Pull requests", "Actions", "Security", "Insights"];
  let tabX = 28;
  for (let i = 0; i < tabs.length; i++) {
    ctx.font = i === 0 ? '600 14px "Plus Jakarta Sans", sans-serif' : '500 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = i === 0 ? "#1F2328" : "#656D76";
    ctx.fillText(tabs[i], tabX, 86);
    const tw = ctx.measureText(tabs[i]).width;
    if (i === 0) {
      ctx.fillStyle = "#FD8C73";
      ctx.fillRect(tabX - 4, 105, tw + 8, 3);
    }
    tabX += tw + 28;
  }

  // ── 2. Repo Root: File List + About Sidebar (y: 128..730) ───────────────
  const leftX = 28;
  const leftW = 594;
  const sideX = 648;
  const sideW = 284;

  // Branch & Code bar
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

  // File tree container
  const displayItems = [
    { name: ".github", type: "dir", msg: "ci: remove WIDGET_JWT_SECRET from build env", time: "2 weeks ago" },
    { name: "app", type: "dir", msg: "rebrand: scrub OpenRemark leftovers from code", time: "2 weeks ago" },
    { name: "components", type: "dir", msg: "feat: dashboard inbox, domain verification & forms", time: "2 weeks ago" },
    { name: "config", type: "dir", msg: "chore: update default SendCMS branding config", time: "2 weeks ago" },
    { name: "docs", type: "dir", msg: "docs: add Astro, Hugo, Next.js & HTML embed guides", time: "3 weeks ago" },
    { name: "lib", type: "dir", msg: "feat: origin allowlist, rate limit & Resend outbox", time: "2 weeks ago" },
    { name: "prisma", type: "dir", msg: "feat: PostgreSQL Prisma 7 schema & migrations", time: "3 weeks ago" },
    { name: "public", type: "dir", msg: "rebrand: add SendCMS logo, favicon & OG image", time: "2 weeks ago" },
    { name: "sdk", type: "dir", msg: "feat: 7 KB vanilla-TS forms/v1.js esbuild bundle", time: "2 weeks ago" },
    { name: "tests", type: "dir", msg: "test: Vitest suite for API, spam filter & SDK", time: "2 weeks ago" },
    { name: "LICENSE", type: "file", msg: "MIT License", time: "1 month ago" },
    { name: "README.md", type: "file", msg: "docs: complete SendCMS quick start & tech stack", time: "2 weeks ago" },
    { name: "package.json", type: "file", msg: "chore: Next.js 16, Prisma 7, Better Auth 1.7", time: "2 weeks ago" },
    { name: "wrangler.jsonc", type: "file", msg: "deploy: Cloudflare Workers OpenNext config", time: "2 weeks ago" },
  ];

  const rowH = 38;
  const headerH = 44;
  const treeH = headerH + displayItems.length * rowH;

  roundRectPath(ctx, leftX, 174, leftW, treeH, 8);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();

  // Latest commit strip
  ctx.save();
  roundRectPath(ctx, leftX, 174, leftW, headerH, 8);
  ctx.clip();
  ctx.fillStyle = "#F6F8FA";
  ctx.fillRect(leftX, 174, leftW, headerH);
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
  ctx.font = '400 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#656D76";
  ctx.fillText(repo.latestCommit.message.slice(0, 34), leftX + 132, 200);
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText(repo.latestCommit.sha, leftX + leftW - 74, 200);

  for (let i = 0; i < displayItems.length; i++) {
    const item = displayItems[i];
    const ry = 174 + headerH + i * rowH;
    ctx.strokeStyle = "#EAECEF";
    ctx.beginPath();
    ctx.moveTo(leftX, ry);
    ctx.lineTo(leftX + leftW, ry);
    ctx.stroke();

    if (item.type === "dir") drawFolderIcon(ctx, leftX + 14, ry + 11);
    else drawFileIcon(ctx, leftX + 14, ry + 11);

    ctx.font = '500 13.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#1F2328";
    ctx.fillText(item.name, leftX + 40, ry + 24);

    ctx.font = '400 12.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#656D76";
    ctx.fillText(item.msg.slice(0, 38), leftX + 178, ry + 24);

    ctx.textAlign = "right";
    ctx.fillText(item.time, leftX + leftW - 14, ry + 24);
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
  ctx.fillText("sendcms.bond", sideX, sideY);
  sideY += 26;

  // Topic tags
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
  ctx.fillText(`${repo.stars} stars`, sideX + 20, sideY);
  sideY += 26;
  ctx.fillText(`${repo.forks} forks`, sideX, sideY);

  // Languages bar
  sideY += 38;
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("Languages", sideX, sideY);
  sideY += 16;

  const totalBytes = Object.values(repo.languages).reduce((a, b) => a + b, 0) || 1;
  const langColors: Record<string, string> = {
    TypeScript: "#3178C6",
    CSS: "#563D7C",
    HTML: "#E34C26",
    JavaScript: "#F1E05A",
  };
  let barX = sideX;
  roundRectPath(ctx, sideX, sideY, sideW, 9, 4.5);
  ctx.save();
  ctx.clip();
  for (const [lang, bytes] of Object.entries(repo.languages)) {
    const segW = Math.max(4, (bytes / totalBytes) * sideW);
    ctx.fillStyle = langColors[lang] || "#8B949E";
    ctx.fillRect(barX, sideY, segW, 9);
    barX += segW;
  }
  ctx.restore();

  sideY += 28;
  for (const [lang, bytes] of Object.entries(repo.languages).slice(0, 4)) {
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
    ctx.fillText(`${pct}%`, sideX + 104, sideY);
    sideY += 21;
  }

  // ── 3. README.md Container (y: 790..3880) ───────────────────────────────
  const readmeX = 28;
  const readmeW = 904;
  const readmeY = 790;

  roundRectPath(ctx, readmeX, readmeY, readmeW, 3080, 10);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#D0D7DE";
  ctx.lineWidth = 1;
  ctx.stroke();

  // README tab header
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
  ctx.fillText("MIT license", readmeX + 132, readmeY + 29);

  // Content padding inside README
  const padX = readmeX + 36;
  const contentW = readmeW - 72;
  let cy = readmeY + 86;

  // SendCMS real logo
  if (assets.logoImg) {
    const targetH = 62;
    const ratio = assets.logoImg.width / Math.max(1, assets.logoImg.height);
    const targetW = targetH * ratio;
    ctx.drawImage(assets.logoImg, padX, cy, targetW, targetH);
    cy += targetH + 22;
  }

  // H1 Title
  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  const h1Lines = wrapLines(ctx, "SendCMS — a contact-form backend for any website", contentW);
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

  // Lead paragraph
  ctx.font = '400 18.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  const leadText =
    "A centralized contact-form backend for static and modern websites — Astro, Hugo, Next.js, WordPress, or plain HTML. Register your domain, create a form, paste one script tag, and every submission lands in a dashboard inbox with spam filtering and email notifications. No server code on your site, no API keys.";
  const leadLines = wrapLines(ctx, leadText, contentW);
  for (const line of leadLines) {
    ctx.fillText(line, padX, cy);
    cy += 28;
  }
  cy += 12;

  // Shields badges
  // Version badge
  roundRectPath(ctx, padX, cy, 118, 26, 4);
  ctx.fillStyle = "#555555";
  ctx.fill();
  ctx.fillStyle = "#007EC6";
  ctx.fillRect(padX + 64, cy, 54, 26);
  ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText("version", padX + 10, cy + 17);
  ctx.fillText("0.0.1", padX + 75, cy + 17);

  // License badge
  roundRectPath(ctx, padX + 128, cy, 108, 26, 4);
  ctx.fillStyle = "#555555";
  ctx.fill();
  ctx.fillStyle = "#4C1";
  ctx.fillRect(padX + 62, cy, 46, 26);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText("license", padX + 10, cy + 17);
  ctx.fillText("MIT", padX + 73, cy + 17);
  cy += 56;

  // ── Key Features Table (Large & Legible, zoomed visual centerpiece) ─────
  ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("Key Features", padX, cy);
  cy += 18;

  const features = [
    ["Domain Verification", "DNS TXT record, HTML meta tag, or verification file"],
    ["Form Builder", "Configurable fields, validation & ready-made embed snippets"],
    ["Submission API", "Origin allowlist, honeypot, Turnstile, rate limits & idempotency"],
    ["Vanilla-TS SDK", "7 KB esbuild script tag + automatic no-JS form fallback"],
    ["Dashboard Inbox", "Full-text search, status filters & bulk triage actions"],
    ["Email Retries", "Outbox queue with Resend delivery & SMTP fallback"],
    ["Admin Auth", "Better Auth 1.7 OAuth (Google, GitHub, Facebook) + email"],
  ];

  const fRowH = 48;
  roundRectPath(ctx, padX, cy, contentW, (features.length + 1) * fRowH, 6);
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();

  ctx.fillStyle = "#F6F8FA";
  ctx.fillRect(padX + 1, cy + 1, contentW - 2, fRowH);
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("Capability", padX + 18, cy + 30);
  ctx.fillText("Built-in Details", padX + 230, cy + 30);

  for (let i = 0; i < features.length; i++) {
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
    ctx.fillText(features[i][0], padX + 18, ry + 30);

    ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#1F2328";
    ctx.fillText(features[i][1], padX + 230, ry + 30);
  }
  cy += (features.length + 1) * fRowH + 46;

  // ── Embed on your site + Supported Frameworks Table ─────────────────────
  ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("Embed on your site", padX, cy);
  cy += 18;

  const codeLines = [
    '<script src="https://sendcms.bond/forms/v1.js"',
    '  data-user-id="YOUR_USER_ID" data-form-id="YOUR_FORM_ID"></script>',
    '<form data-cms-form>',
    '  <input name="name" placeholder="Your name" required />',
    '  <input name="email" type="email" placeholder="you@example.com" required />',
    '  <textarea name="message" placeholder="Your message" required></textarea>',
    '  <button type="submit">Send</button>',
    '</form>',
  ];
  const codeBoxH = codeLines.length * 26 + 28;
  roundRectPath(ctx, padX, cy, contentW, codeBoxH, 8);
  ctx.fillStyle = "#F6F8FA";
  ctx.fill();
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();

  ctx.font = '500 14.5px "JetBrains Mono", monospace';
  for (let i = 0; i < codeLines.length; i++) {
    ctx.fillStyle = i < 2 ? "#0550AE" : "#1F2328";
    ctx.fillText(codeLines[i], padX + 20, cy + 30 + i * 26);
  }
  cy += codeBoxH + 38;

  // Supported Frameworks Table (large & legible)
  ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("Supported Platforms & Guides", padX, cy);
  cy += 18;

  const platforms = [
    ["Astro", "Static & SSR sites", "docs/embed-astro.md", "No server code"],
    ["Hugo", "Static site generator", "docs/embed-hugo.md", "No-JS fallback"],
    ["Next.js", "App & Pages Router", "docs/embed-nextjs.md", "7 KB SDK"],
    ["WordPress", "Drop-in HTML + script", "Origin allowlist", "No API keys"],
    ["Plain HTML", "Any static host", "docs/embed-html.md", "One script tag"],
  ];

  const pRowH = 52;
  roundRectPath(ctx, padX, cy, contentW, (platforms.length + 1) * pRowH, 6);
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();
  ctx.fillStyle = "#F6F8FA";
  ctx.fillRect(padX + 1, cy + 1, contentW - 2, pRowH);

  ctx.font = '700 15.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("Platform", padX + 18, cy + 32);
  ctx.fillText("Target", padX + 190, cy + 32);
  ctx.fillText("Guide / Mode", padX + 430, cy + 32);
  ctx.fillText("Benefit", padX + 665, cy + 32);

  for (let i = 0; i < platforms.length; i++) {
    const ry = cy + (i + 1) * pRowH;
    ctx.fillStyle = i % 2 === 1 ? "#F6F8FA" : "#FFFFFF";
    ctx.fillRect(padX + 1, ry, contentW - 2, pRowH);
    ctx.strokeStyle = "#D0D7DE";
    ctx.beginPath();
    ctx.moveTo(padX, ry);
    ctx.lineTo(padX + contentW, ry);
    ctx.stroke();

    ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#0969DA";
    ctx.fillText(platforms[i][0], padX + 18, ry + 32);

    ctx.font = '500 15.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#1F2328";
    ctx.fillText(platforms[i][1], padX + 190, ry + 32);

    ctx.font = '500 14.5px "JetBrains Mono", monospace';
    ctx.fillStyle = "#656D76";
    ctx.fillText(platforms[i][2], padX + 430, ry + 32);

    ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#1A7F37";
    ctx.fillText(platforms[i][3], padX + 665, ry + 32);
  }
  cy += (platforms.length + 1) * pRowH + 46;

  // ── Tech Stack Table (Technical Setup Highlight #1) ─────────────────────
  ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("Tech stack", padX, cy);
  cy += 18;

  const techStack = [
    ["Framework", "Next.js 16 App Router"],
    ["Database", "PostgreSQL (Prisma)"],
    ["ORM", "Prisma 7"],
    ["Admin auth", "Better Auth 1.7 (Google / GitHub / Facebook OAuth + email)"],
    ["Email", "Resend (or SMTP fallback)"],
    ["UI", "shadcn/ui + Tailwind v4"],
    ["Validation", "Zod"],
    ["SDK", "Vanilla TS → esbuild (7 KB)"],
    ["Tests", "Vitest"],
  ];

  const tRowH = 48;
  roundRectPath(ctx, padX, cy, contentW, (techStack.length + 1) * tRowH, 6);
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();
  ctx.fillStyle = "#F6F8FA";
  ctx.fillRect(padX + 1, cy + 1, contentW - 2, tRowH);
  ctx.font = '700 15.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("Layer", padX + 18, cy + 30);
  ctx.fillText("Tech", padX + 220, cy + 30);

  for (let i = 0; i < techStack.length; i++) {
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
    ctx.fillText(techStack[i][0], padX + 18, ry + 30);

    ctx.font = '500 15.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#0969DA";
    ctx.fillText(techStack[i][1], padX + 220, ry + 30);
  }
  cy += (techStack.length + 1) * tRowH + 46;

  // ── Quick Start & Environment Variables (Technical Setup Highlight #2) ──
  ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("Quick start & Technical setup", padX, cy);
  cy += 18;

  const quickLines = [
    "# 1. Install",
    "pnpm install",
    "# 2. Configure .env (PostgreSQL, Better Auth, Resend)",
    "cp .env.example .env",
    "# 3. Database generate & migrate",
    "pnpm db:generate && pnpm db:migrate",
    "# 4. Build 7 KB SDK bundle + start dev server",
    "pnpm dev",
  ];
  const qBoxH = quickLines.length * 25 + 26;
  roundRectPath(ctx, padX, cy, contentW, qBoxH, 8);
  ctx.fillStyle = "#F6F8FA";
  ctx.fill();
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();
  ctx.font = '500 14.5px "JetBrains Mono", monospace';
  for (let i = 0; i < quickLines.length; i++) {
    ctx.fillStyle = quickLines[i].startsWith("#") ? "#656D76" : "#1F2328";
    ctx.fillText(quickLines[i], padX + 20, cy + 28 + i * 25);
  }
  cy += qBoxH + 34;

  // Environment Variables Table
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("Environment variables & Deployment", padX, cy);
  cy += 16;

  const envVars = [
    ["DATABASE_URL", "PostgreSQL connection string (?sslmode=verify-full)"],
    ["BETTER_AUTH_SECRET", "Better Auth 32-byte secret (no fallback)"],
    ["BETTER_AUTH_URL", "Public app URL for OAuth callbacks"],
    ["RESEND_API_KEY", "Resend API key for email notifications & retries"],
    ["CRON_SECRET", "Bearer token for email-outbox cron"],
    ["Deploy Targets", "Vercel · Cloudflare Workers (wrangler.jsonc)"],
  ];

  const eRowH = 44;
  roundRectPath(ctx, padX, cy, contentW, (envVars.length + 1) * eRowH, 6);
  ctx.strokeStyle = "#D0D7DE";
  ctx.stroke();
  ctx.fillStyle = "#F6F8FA";
  ctx.fillRect(padX + 1, cy + 1, contentW - 2, eRowH);
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1F2328";
  ctx.fillText("Variable / Target", padX + 18, cy + 28);
  ctx.fillText("Configuration", padX + 268, cy + 28);

  for (let i = 0; i < envVars.length; i++) {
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
    ctx.fillText(envVars[i][0], padX + 18, ry + 28);

    ctx.font = '500 14.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#1F2328";
    ctx.fillText(envVars[i][1], padX + 268, ry + 28);
  }
  cy += (envVars.length + 1) * eRowH + 44;

  // ── Honest Proof & License Footer (NO invented Star History chart) ──────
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
  ctx.fillText(`${repo.stars} stars · ${repo.license} License`, padX + 56, cy + 91);

  ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#0969DA";
  ctx.fillText(`Homepage: ${repo.homepage}   ·   Checked ${repo.checkedAt}`, padX + 26, cy + 130);

  ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#1A7F37";
  ctx.fillText("Free & Open Source · No server code on your site · No API keys", padX + 26, cy + 158);

  return canvas;
}

/**
 * Generates smooth, monotonically top-to-bottom camera keyframes locked to the voiceover
 * timeline so scrolling and zooming align with every beat.
 */
export function buildMonotonicCameraKeyframes(plan: TimelinePlan): CameraKeyframe[] {
  const findStart = (id: string, fallback: number) =>
    plan.chunks.find((c) => c.id === id)?.startSec ?? fallback;

  return [
    { timeSec: 0.0, cropX: 0, cropY: 0, cropW: 960 }, // Repo root + file list + About
    { timeSec: findStart("c03", 2.4), cropX: 16, cropY: 460, cropW: 860 }, // File list scrolling into README
    { timeSec: findStart("c05", 5.0), cropX: 38, cropY: 810, cropW: 720 }, // README Hero + Logo + Tagline ("It's called SendCMS")
    { timeSec: findStart("c07", 7.8), cropX: 38, cropY: 1260, cropW: 720 }, // Key Features table
    { timeSec: findStart("c09", 10.8), cropX: 38, cropY: 1690, cropW: 730 }, // Embed code + Supported Platforms table
    { timeSec: findStart("c11", 13.8), cropX: 38, cropY: 1960, cropW: 740 }, // Platforms table ("No server code, no API keys")
    { timeSec: findStart("c13", 16.8), cropX: 38, cropY: 2370, cropW: 730 }, // Tech Stack table (Next.js 16, PostgreSQL, Prisma 7, Better Auth)
    { timeSec: findStart("c16", 20.6), cropX: 38, cropY: 2790, cropW: 730 }, // Quick start & Env vars (Resend, CRON_SECRET)
    { timeSec: findStart("c19", 24.4), cropX: 38, cropY: 2890, cropW: 740 }, // Proof & MIT / 7 stars summary
    { timeSec: Math.max(0.1, plan.endCardStartSec - 0.25), cropX: 38, cropY: 2895, cropW: 740 },
  ];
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
  const words = text.trim().split(/\s+/);
  const keywordSet = new Set(keywords.map((k) => k.toLowerCase()));
  const maxLineWidth = 840; // Inside 972px inset window with safe padding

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
  while (metrics.totalW > maxLineWidth && fontSize > 42) {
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

    // Keyword nouns: deep navy blue fill (#0A3A82) with thick white outline
    // Normal words: white fill (#FFFFFF) with thick black outline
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
  faviconImg: HTMLImageElement | null,
) {
  const siteLabel = "sendcms.bond";
  ctx.save();
  ctx.font = '800 35px "Plus Jakarta Sans", sans-serif';
  const textW = ctx.measureText(siteLabel).width;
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
  if (faviconImg) {
    ctx.save();
    roundRectPath(ctx, iconX, iconY, iconSize, iconSize, 12);
    ctx.clip();
    ctx.drawImage(faviconImg, iconX, iconY, iconSize, iconSize);
    ctx.restore();
  } else {
    roundRectPath(ctx, iconX, iconY, iconSize, iconSize, 12);
    ctx.fillStyle = "#0891B2";
    ctx.fill();
    ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#FFFFFF";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText("SC", iconX + iconSize / 2, iconY + iconSize / 2 + 1);
  }

  ctx.font = '800 35px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#0A3A82";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(siteLabel, iconX + iconSize + gap, pillY + pillH / 2 + 1);
  ctx.restore();
}

function drawEndCard(
  ctx: CanvasRenderingContext2D,
  repo: RepoMetadata,
  faviconImg: HTMLImageElement | null,
) {
  // Solid near-black background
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

  // 3. Repo name, very large, bold white
  ctx.font = '900 124px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(repo.name, CANVAS_W / 2, 882);

  // 4. Yellow star + honest real star count
  const starText = `${repo.stars} stars`;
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

  // Persistent watermark pill stays at bottom
  drawWatermarkPill(ctx, faviconImg);
}

/**
 * Deterministic 1080x1920 frame renderer for both live preview and 30fps MP4 export.
 */
export function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  pageCanvas: HTMLCanvasElement,
  blurScratchCanvas: HTMLCanvasElement,
  repo: RepoMetadata,
  assets: RendererAssets,
  plan: TimelinePlan,
  keyframes: CameraKeyframe[],
  timeSec: number,
) {
  if (timeSec >= plan.endCardStartSec) {
    drawEndCard(ctx, repo, assets.faviconImg);
    return;
  }

  const cam = sampleCamera(keyframes, timeSec);
  const cropW = cam.cropW;
  const cropH = cropW * (VIEW_H / WIN_W);
  const maxCropY = PAGE_LOGICAL_H - cropH;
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
    // Fallback if filter unsupported; downscaled blurScratchCanvas still provides soft blur
  }
  ctx.drawImage(blurScratchCanvas, -40, -40, CANVAS_W + 80, CANVAS_H + 80);
  ctx.restore();

  // Subtle darkened grey wash for contrast matching reference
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

  // Traffic-light dots
  const dotColors = ["#FF5F56", "#FFBD2E", "#27C93F"];
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(WIN_X + 38 + i * 28, WIN_Y + CHROME_H / 2, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = dotColors[i];
    ctx.fill();
  }

  // Rounded URL bar showing github.com/DashingMZA/sendcms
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
  ctx.fillText(urlText, barX + barW / 2, barY + barH / 2 + 1);
  ctx.textAlign = "left";

  // Scrolling Light-Mode GitHub Page Viewport
  ctx.drawImage(
    pageCanvas,
    sx,
    sy,
    sw,
    sh,
    WIN_X,
    WIN_Y + CHROME_H,
    WIN_W,
    VIEW_H,
  );

  // 3. Captions inside lower part of the inset window (NO background box)
  const activeChunk = plan.chunks.find(
    (c) => c.showCaption && timeSec >= c.startSec && timeSec < c.endSec,
  );
  if (activeChunk) {
    drawCaptionLine(ctx, activeChunk.text, activeChunk.keywords, WIN_Y + WIN_H - 175);
  }

  ctx.restore();

  // Subtle 1px crisp border on inset window
  roundRectPath(ctx, WIN_X, WIN_Y, WIN_W, WIN_H, WIN_RADIUS);
  ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // 4. Persistent Watermark Pill below the inset window
  drawWatermarkPill(ctx, assets.faviconImg);
}
