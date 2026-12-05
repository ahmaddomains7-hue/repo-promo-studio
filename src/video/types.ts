export type CaptionBeat =
  | "hook"
  | "name"
  | "platforms"
  | "differentiator"
  | "tech-setup"
  | "features"
  | "proof"
  | "cta"
  | "end-card";

export interface CaptionChunk {
  id: string;
  text: string;
  keywords: string[];
  beat: CaptionBeat;
  defaultSpeechSec: number;
  pauseAfterSec: number;
  showCaption: boolean;
}

export interface TimedChunk extends CaptionChunk {
  startSec: number;
  endSec: number;
  speechEndSec: number;
  wavBase64?: string;
}

export interface RepoFileItem {
  name: string;
  type: "dir" | "file";
  msg?: string;
  time?: string;
}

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
  contents: RepoFileItem[];
  latestCommit: { sha: string; message: string; date: string };
  readme: string;
  checkedAt: string;
  source: "live" | "snapshot";
  ownerAvatarDataUrl?: string;
  repoLogoDataUrl?: string;
  faviconDataUrl?: string;
}

export interface RepoBadge {
  label: string;
  value: string;
  color: string;
}

export interface RepoVideoPlan {
  displayTitle: string;
  tagline: string;
  badges: RepoBadge[];
  featuresTitle: string;
  features: Array<[string, string]>;
  codeSnippetTitle: string;
  codeLines: string[];
  platformsTitle: string;
  platformsHeaders: [string, string, string, string];
  platformsRows: Array<[string, string, string, string]>;
  techStackTitle: string;
  techStackRows: Array<[string, string]>;
  setupTitle: string;
  setupCodeLines: string[];
  envTitle: string;
  envRows: Array<[string, string]>;
  watermarkText: string;
  starLabel: string;
  chunks: CaptionChunk[];
}
