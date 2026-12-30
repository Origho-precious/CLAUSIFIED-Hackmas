import type { Box } from "../utils/manual";

export type Mask = { box: Box; kind: string; at: number };

const patterns: [string, RegExp][] = [
  ["Email", /[\w.+-]+\s*@\s*[\w.-]+\.\w+/],
  [
    "Credential",
    /(?:api[ _-]?key|password|secret|access[ _-]?token)\s*[:=]|\bsk[-_][a-z0-9_-]{8,}/i,
  ],
  ["Phone", /(?:\+?\d[ ().-]*){10,15}/],
  ["Amount", /[$€£]\s*\d/],
];

export function classify(text: string, phrase: string) {
  const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, "");
  if (phrase.trim() && normalize(text).includes(normalize(phrase))) return "Private phrase";
  return patterns.find(([, pattern]) => pattern.test(text))?.[0];
}

// One fixed mask for the whole clip. Never shrink the protected area when OCR jitters.
export function collect(masks: Mask[], next: Mask) {
  const [x, y, w, h] = next.box;
  const previous = masks.find(
    ({ kind, box: [a, b, c, d] }) =>
      kind === next.kind &&
      Math.abs(a - x) < 12 &&
      Math.abs(b - y) < 12 &&
      Math.abs(w - c) < 24 &&
      Math.abs(h - d) < 12,
  );
  if (!previous) {
    masks.push(next);
    return;
  }
  const [a, b, c, d] = previous.box;
  const left = Math.min(a, x),
    top = Math.min(b, y);
  previous.box = [left, top, Math.max(a + c, x + w) - left, Math.max(b + d, y + h) - top];
}

export function paddedBox([x, y, w, h]: Box, width: number, height: number): Box {
  const left = Math.max(0, x - 8),
    top = Math.max(0, y - 6);
  return [left, top, Math.min(width, x + w + 8) - left, Math.min(height, y + h + 6) - top];
}

export function samples(duration: number) {
  return Array.from({ length: Math.ceil(duration * 2) }, (_, i) => i / 2);
}
