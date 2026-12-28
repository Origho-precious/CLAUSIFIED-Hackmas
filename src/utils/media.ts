import { profileHeaders } from "./memory";
import { send, type Clip, type Finding } from "../model";

export async function loadSample(): Promise<Clip> {
  const res = await fetch("/sample.json");
  if (!res.ok) throw new Error("Could not load the sample video.");
  return { ...(await res.json()), url: "/sample.mp4" };
}

export async function sourceBlob(clip: Clip, signal?: AbortSignal): Promise<Blob> {
  if (clip.file) return clip.file;
  const response = await fetch(clip.url, { signal });
  if (!response.ok) throw new Error("Could not read this video.");
  return response.blob();
}

export async function loadDemoFile(demo: NonNullable<Clip["demo"]>, signal: AbortSignal) {
  const response = await fetch("/" + demo + "-demo.mp4", { signal });
  if (!response.ok) throw new Error("Could not load the demo.");
  return new File(
    [await response.blob()],
    demo === "tracking" ? "Tracking demo.mp4" : "One-frame email.mp4",
    { type: "video/mp4" },
  );
}

export async function scanVideo(file: File, phrases: string, speech: boolean, signal: AbortSignal) {
  const response = await send(
    "scan",
    file,
    { phrases, speech: String(speech) },
    signal,
    profileHeaders(),
  );
  return response.json() as Promise<Omit<Clip, "name" | "url" | "file">>;
}

export type ExportChecks = {
  maskedFrames: number;
  masks: number;
  mutes: number;
  movingMasks?: number;
  motionSamples?: number;
  sha256: string;
};

export async function renderVideo(clip: Clip, edits: Finding[], signal: AbortSignal) {
  const source = await sourceBlob(clip, signal);
  const cuts = edits.map(({ start, end, box, keyframes }) => ({ start, end, box, keyframes }));
  const response = await send("export", source, { edits: JSON.stringify(cuts) }, signal);
  const checks: ExportChecks | null = JSON.parse(
    response.headers.get("X-Clausified-Checks") || "null",
  );
  const masks = edits.filter((edit) => edit.box).length;
  const moving = edits.filter((edit) => edit.keyframes?.length).length;
  if (
    !checks ||
    !Number.isSafeInteger(checks.maskedFrames) ||
    (masks ? checks.maskedFrames <= 0 : checks.maskedFrames !== 0) ||
    (checks.movingMasks ?? 0) !== moving ||
    (checks.motionSamples ?? 0) < moving ||
    checks.masks !== masks ||
    checks.mutes !== edits.length - masks ||
    !/^[a-f0-9]{64}$/.test(checks.sha256)
  ) {
    throw new Error("The server did not confirm all requested edits. Reload and try again.");
  }
  return { blob: await response.blob(), checks };
}
