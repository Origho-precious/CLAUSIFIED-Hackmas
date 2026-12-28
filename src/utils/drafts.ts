import { z } from "zod";
import type { Clip } from "../model";
import type { Snapshot } from "./manual";

const key = "clausified.review.v1";
const audience = z.enum(["Public", "Client", "Internal"]);
const box = z.tuple([
  z.int().nonnegative(),
  z.int().nonnegative(),
  z.int().positive(),
  z.int().positive(),
]);
const visual = [
  "API key",
  "Email address",
  "Phone number",
  "Revenue figure",
  "Private phrase",
  "Project name",
  "Saved phrase",
];
const finding = z.object({
  kind: z.enum([
    ...visual,
    ...visual.map((kind) => "Spoken " + kind.toLowerCase()),
    "Unrecognized audio",
    "Unscanned audio",
    "Manual mute",
    "Manual mask",
    "Moving mask",
  ]),
  manual: z.boolean().optional(),
  seenAt: z.number().nonnegative().optional(),
  protectFor: z.array(audience).max(3).optional(),
  start: z.number().nonnegative(),
  end: z.number().positive(),
  box: box.optional(),
  keyframes: z
    .array(z.object({ offset: z.number().positive().max(1), box }))
    .min(1)
    .max(11)
    .optional(),
});

// Whitelist the persisted fields at both boundaries. Never stringify the live clip or review.
const schema = z
  .object({
    version: z.literal(1),
    saved: z.int().positive().max(8640000000000000),
    source: z.enum(["sample", "tracking", "flash", "file"]),
    digest: z.string().regex(/^[a-f0-9]{64}$/),
    width: z.int().positive().max(2048),
    height: z.int().positive().max(2048),
    duration: z.number().positive().max(90),
    audio: z.boolean(),
    frameTimes: z.array(z.number().nonnegative()).max(12000).optional(),
    visualScan: z
      .object({
        mode: z.enum(["regular", "adaptive"]),
        extra: z.int().min(0).max(24),
        skipped: z.int().min(0).max(12000),
      })
      .optional(),
    playhead: z.number().nonnegative(),
    chosen: z.int().nonnegative(),
    audience,
    findings: z.array(finding).max(300),
    enabled: z.array(z.boolean()).max(300),
  })
  .refine((d) => {
    if (
      d.frameTimes?.some((t, i, times) => t >= d.duration || (i > 0 && t <= times[i - 1])) ||
      d.playhead > d.duration ||
      d.chosen >= Math.max(1, d.findings.length) ||
      d.enabled.length !== d.findings.length ||
      d.width * d.height > 1920 * 1080
    )
      return false;
    let total = 0;
    function fits([x, y, w, h]: z.infer<typeof box>) {
      return x + w <= d.width && y + h <= d.height;
    }
    return d.findings.every((f) => {
      if (f.start >= f.end || f.end > d.duration || (f.box ? !fits(f.box) : !d.audio)) return false;
      if (f.seenAt !== undefined && (!f.box || f.seenAt < f.start || f.seenAt >= f.end))
        return false;
      if (!f.keyframes) return true;
      total += f.keyframes.length;
      let previous = 0;
      for (const frame of f.keyframes) {
        if (!fits(frame.box) || (frame.offset - previous) * (f.end - f.start) < 0.01 - 1e-8)
          return false;
        previous = frame.offset;
      }
      return !!f.box && previous === 1 && total <= 300;
    });
  });

export type Draft = z.infer<typeof schema>;
type Slot = Draft | "invalid" | "unavailable" | null;

export async function fingerprint(file: Blob) {
  if (file.size > 64 * 1024 * 1024) throw new Error("Choose a clip up to 64 MiB.");
  if (!globalThis.crypto?.subtle) throw new Error("Drafts require HTTPS or localhost.");
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, "0")).join("");
}

export function readDraft(): Slot {
  let raw: string | null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return "unavailable";
  }
  if (raw === null) return null;
  if (raw.length > 320000) return "invalid";
  try {
    return schema.parse(JSON.parse(raw));
  } catch {
    return "invalid";
  }
}

export function saveDraft(clip: Clip, review: Snapshot, playhead: number, digest: string): Draft {
  const parsed = schema.safeParse({
    version: 1,
    saved: Date.now(),
    digest,
    source: clip.demo ?? (clip.file ? "file" : "sample"),
    ...(clip.visualScan ? { visualScan: clip.visualScan } : {}),
    width: clip.width,
    height: clip.height,
    duration: clip.duration,
    audio: clip.audio,
    ...(clip.frameTimes ? { frameTimes: clip.frameTimes } : {}),
    playhead: Math.min(playhead, clip.duration),
    findings: review.findings,
    chosen: review.chosen,
    audience: review.audience,
    enabled: review.enabled,
  });
  if (!parsed.success) throw new Error("Check the edits and time range before saving.");
  try {
    localStorage.setItem(key, JSON.stringify(parsed.data));
  } catch {
    throw new Error("Could not save. Check browser storage permissions and available space.");
  }
  return parsed.data;
}

export function deleteDraft() {
  try {
    localStorage.removeItem(key);
  } catch {
    throw new Error("This browser blocked draft deletion.");
  }
}

export async function resumeDraft(draft: Draft, file: File): Promise<Clip> {
  if ((await fingerprint(file)) !== draft.digest)
    throw new Error(
      "This video differs from the saved original. Choose the exact file you reviewed.",
    );
  const { width, height, duration, audio, findings } = draft;
  return {
    width,
    height,
    duration,
    audio,
    findings,
    file,
    name: file.name,
    url: URL.createObjectURL(file),
    frameTimes: draft.frameTimes,
    demo: draft.source === "tracking" || draft.source === "flash" ? draft.source : undefined,
    visualScan: draft.visualScan,
  };
}
