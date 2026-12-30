import {
  Input,
  BlobSource,
  MP4,
  WEBM,
  QTFF,
  CanvasSink,
  CanvasSource,
  BufferTarget,
  Output,
  Mp4OutputFormat,
  WebMOutputFormat,
  canEncodeVideo,
} from "mediabunny";
import { validBox } from "../utils/manual";
import type { Mask } from "./masks";

export type Size = { width: number; height: number; duration: number };
export type Job = { signal: AbortSignal; update: (status: string) => void };

export function validate(size: Size) {
  const { width, height, duration } = size;
  if (
    !Number.isFinite(duration) ||
    duration <= 0 ||
    duration > 60 ||
    !width ||
    !height ||
    Math.max(width, height) > 1920 ||
    Math.min(width, height) > 1080
  )
    throw new Error("Choose a clip up to 60 seconds and 1080p.");
}

export async function openVideo(file: File) {
  const input = new Input({ source: new BlobSource(file), formats: [MP4, WEBM, QTFF] });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) throw new Error("Unsupported codec");
    const start = await track.getFirstTimestamp();
    const size = {
      width: await track.getDisplayWidth(),
      height: await track.getDisplayHeight(),
      duration: (await track.computeDuration()) - start,
    };
    validate(size);
    return { input, start, ...size, sink: new CanvasSink(track, { poolSize: 2 }) };
  } catch (error) {
    input.dispose();
    throw error;
  }
}

export async function render(file: File, masks: Mask[], { signal, update }: Job) {
  const video = await openVideo(file);
  try {
    signal.throwIfAborted();
    const { width, height, start, duration } = video;
    if (!masks.length || masks.some((mask) => !validBox(mask.box, video)))
      throw new Error("Invalid mask");
    const canvas = document.createElement("canvas");
    canvas.width = width + (width % 2);
    canvas.height = height + (height % 2);
    const ctx = canvas.getContext("2d", { alpha: false })!;
    const quality = { width: canvas.width, height: canvas.height, bitrate: 4_000_000 };
    const mp4 = await canEncodeVideo("avc", quality);
    if (!mp4 && !(await canEncodeVideo("vp9", quality))) throw new Error("No encoder");
    const target = new BufferTarget();
    const output = new Output({
      format: mp4 ? new Mp4OutputFormat() : new WebMOutputFormat(),
      target,
    });
    const source = new CanvasSource(canvas, {
      codec: mp4 ? "avc" : "vp9",
      bitrate: quality.bitrate,
    });
    // No source tracks, metadata or audio are copied into the new file.
    output.addVideoTrack(source);
    await output.start();
    try {
      let count = 0;
      let end = 0;
      for await (const frame of video.sink.canvases()) {
        signal.throwIfAborted();
        if (++count > 3600 || frame.canvas.width !== width || frame.canvas.height !== height)
          throw new Error("Unsupported frame sequence");
        ctx.drawImage(frame.canvas, 0, 0);
        ctx.fillStyle = "#000";
        for (const { box } of masks) ctx.fillRect(...box);
        const time = Math.max(0, frame.timestamp - start);
        await source.add(time, frame.duration);
        end = time + frame.duration;
        update("Rendering · " + Math.min(99, Math.round((100 * end) / duration)) + "%");
      }
      if (!count || end < duration - 0.1) throw new Error("Incomplete export");
      signal.throwIfAborted();
      await output.finalize();
      return new Blob([target.buffer!], { type: mp4 ? "video/mp4" : "video/webm" });
    } catch (error) {
      await output.cancel().catch(() => {});
      throw error;
    }
  } finally {
    video.input.dispose();
  }
}
