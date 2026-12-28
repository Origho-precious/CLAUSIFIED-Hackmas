import type { Clip } from "../model";

// The two bundled videos have fixed rates. Uploaded clips use measured timestamps.
function fixedRate(count: number, fps: number) {
  return Array.from({ length: count }, (_, i) => Number((i / fps).toFixed(6)));
}
const sample = fixedRate(200, 10);
const tracking = fixedRate(144, 24);

export function timestamps(clip: Pick<Clip, "file" | "demo" | "frameTimes">) {
  if (clip.demo === "tracking") return tracking;
  return clip.file ? (clip.frameTimes ?? []) : sample;
}

// Last presentation timestamp at or before the playhead, including variable-rate video.
export function frameIndex(times: number[], time: number) {
  let lo = 0,
    hi = times.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (times[mid] <= time) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

export function frameWindow(times: number[], time: number, start: number, end: number) {
  const first = frameIndex(times, start);
  const last = frameIndex(times, Math.max(start, end - 0.000001));
  const index = frameIndex(times, Math.min(time, Math.max(start, end - 0.000001)));
  return {
    index,
    previous: index > first ? Math.max(start, times[index - 1]) : undefined,
    next: index < last ? times[index + 1] : undefined,
  };
}
