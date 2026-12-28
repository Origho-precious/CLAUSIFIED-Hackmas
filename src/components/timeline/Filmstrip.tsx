import { memo, useLayoutEffect, useRef } from "react";
import type { Clip } from "../../model";
import { paintFrame, thumbnail } from "../../utils/timeline";

export const Filmstrip = memo(function Filmstrip({ clip }: { clip: Clip }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    // Clear stale thumbnails before paint when a new mask changes the preview.
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    const video = document.createElement("video");
    video.muted = true;
    video.preload = "auto";
    let index = 0;
    video.onloadeddata = () => (video.currentTime = 0.01);
    video.onseeked = () => {
      paintFrame(context, video, clip, index);
      if (++index < thumbnail.count) video.currentTime = (clip.duration * index) / thumbnail.count;
    };
    video.src = clip.url;
    return () => {
      video.onloadeddata = video.onseeked = null;
      video.removeAttribute("src");
      video.load();
    };
  }, [clip]);
  return (
    <canvas
      aria-hidden="true"
      width={thumbnail.count * thumbnail.width}
      height={thumbnail.height}
      ref={canvas}
    />
  );
});
