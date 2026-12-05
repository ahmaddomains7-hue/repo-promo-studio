---
name: github-scroll-inset-blue-captions
description: Use when a user wants a repo promo video in the Agent Reach / DevPik style — a slow scroll down a light-mode GitHub page in an inset browser window (with URL bar) over a blurred copy of the same page, large white captions with navy-blue keywords and no box, a list-driven script, a name reveal twice, and a short black end card with a link-in-description call to action. Best for a tool with a long compatibility / works-with list. Runs about 25-35 seconds.
---

# GitHub Scroll — Inset, Blue Captions

Reference: Facebook Reel 28885782044378547, DevPik,
"Agent Reach — gives your AI agent eyes to see the entire internet".
Hook: "gives your AI agent eyes to see the entire internet."
Reference length: 27 seconds (about 26s scroll + about 1s end card).

## When to use

The repo's strength is a list: what it reads, what it works with,
what it is compatible with. The story is capability first, name
twice, list, differentiators, compatibility, proof, link.
Use when the list is the selling point.

## Visual template

### Canvas and background
- 1080x1920, 30fps.
- LIGHT-mode GitHub page only — the only light-mode style of the
  three.
- Behind the window: a blurred, darkened grey copy of the same
  page fills the top and bottom of the frame.

### Inset browser window
- Centred vertically and horizontally, rounded corners, soft
  shadow, nearly full frame width with a small margin each side.
- Has a browser top bar: red / yellow / green traffic-light dots
  on the left and a rounded address bar showing
  `github.com/<owner>/<repo>` (the repo's real path).
- No presenter face, no live demo, no terminal.

### Scroll content (slow, continuous scroll top to bottom)
1. Repo root: file list, About box, languages.
2. README hero: title, tagline, badges.
3. README feature / compatibility TABLE, zoomed so the rows are
   large and legible. This table is the main visual. The reader
   does not need to read every cell, but text must be sharp and
   crisp, not tiny blur.
4. Feature list and "supported platforms" section if the README
   has them.
5. Star History chart near the end ONLY if the star count it
   implies is honest. If the repo is small or the chart is flat,
   skip it and show the badges and star count as text. The
   reference repo had a real rising chart at 86k stars. Never
   invent or fake a rising chart.

### Captions
- Large, heavy, rounded sans-serif, 1 short line at a time
  (2-4 words), centred horizontally, NO background box.
- Placed inside the lower part of the inset window, directly
  over the page text (not in the blurred area below).
- Normal words: WHITE fill with thick BLACK outline.
- Keyword nouns (names, platforms, tools, numbers): deep NAVY
  BLUE fill (about #0A3A7A to #0B3A8C) with a thick WHITE
  outline. The blue is dark, not a bright cyan or sky blue.
- Keep captions inside the safe area. Check every frame for text
  overflow and edge clipping before rendering.

### Watermark pill (persistent, all frames including end card)
- Bottom centre, white / very light grey rounded pill with a soft
  shadow, below the inset window.
- Contents: a small project logo on the left + the project's
  site in bold navy blue on the right, for example
  [logo] "sendcms.bond" (in the reference: DP logo +
  "www.devpik.com").
- Use the repo's own logo and homepage, never the reference
  creator's. If the repo has no logo, use a simple monogram of
  the project's initials in the same size and colour. If the repo
  has no homepage, use the GitHub path `github.com/<owner>/<repo>`.

### End card (about 1 second, last beat)
- Solid near-black background, centred stack:
  1. small green uppercase letter-spaced label: "OPEN SOURCE"
  2. owner name in light grey, followed by "/"
  3. repo name, very large, bold white
  4. yellow star + star count, for example "★ 86k stars"
     (only the real count, rounded down)
  5. white uppercase letter-spaced line: "FREE & OPEN SOURCE"
  6. white rounded button with black text: "LINK IN DESCRIPTION"
- Watermark pill stays at the bottom.
- The video then loops back to the start.

## Coverage order

1. Hook — capability claim, in the first 3 seconds.
2. Name reveal TWICE — "It's called <Name>." then "<Name> — ..."
   in the next chunk.
3. What it reads / works with — the list, one item group per
   caption chunk (for example "Reddit," / "GitHub," / "all
   through one command").
4. Differentiators — what it does not need (no API fees, no
   server code, no API keys — only if the README says so).
5. Compatibility — the tools / frameworks it works with, from
   the README (for example "It works with Claude ...").
6. Proof — star count with the date checked, licence, "free and
   open source". Never inflate stars or invent a rising chart.
7. CTA — "If you <use case>, ... It's free and open source."
   Then the end card with "Link in description." Then loop.

## What to leave out

No install command read aloud, no terminal run, no invented
compatibility, no invented star history. If a list item is not
in the README, leave it out.

## Voice / TTS

Flat, fast male synthetic voiceover, English, speed 120-130 with
Muse TTS. One audio file per caption chunk, each chunk 2-4 words
long. Leave about 0.4-0.5 second of silence between chunks (a
chunk about every 2-3 seconds in the reference). Total duration
follows the repo info, not a fixed number: aim for about 25-35
seconds, and never pad to reach a length. If the list is long,
group items instead of adding more time.

## Adapting to any repo

Keep the template fixed: same light inset window with URL bar,
same blurred background, same white-and-navy caption style, same
watermark pill (logo + site), same list-driven order, same black
end card. Only change: repo name and path, lists, differentiators,
compatibility, proof, logo and homepage watermark. Check every
frame for text overflow before rendering.
