import { previewBox } from "./motion";
import type { Clip } from "../model";

export const thumbnail = { width: 128, height: 72, count: 18 };

export function paintFrame(
  context: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  clip: Clip,
  index: number,
) {
  const { width, height } = thumbnail;
  const offset = index * width;
  context.drawImage(video, offset, 0, width, height);
  // Filmstrip thumbnails stay covered even while comparing the original.
  for (const finding of clip.findings) {
    const { start, end } = finding;
    const box = previewBox(finding, video.currentTime);
    if (!box || video.currentTime < start || video.currentTime > end) continue;
    const [x, y, w, h] = box;
    context.fillRect(
      offset + Math.floor((x * width) / clip.width),
      Math.floor((y * height) / clip.height),
      Math.ceil((w * width) / clip.width) + 1,
      Math.ceil((h * height) / clip.height) + 1,
    );
  }
}

export function waveformPeaks(samples: Float32Array, count = 480) {
  const stride = Math.max(1, Math.floor(samples.length / count));
  const values = Array.from({ length: count }, (_, i) => {
    let peak = 0;
    for (let j = i * stride; j < (i + 1) * stride; j += 4) {
      peak = Math.max(peak, Math.abs(samples[j] ?? 0));
    }
    return Math.sqrt(peak);
  });
  const max = Math.max(0.01, ...values);
  return values.map((value) => value / max);
}
