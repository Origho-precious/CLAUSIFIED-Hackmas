import { memo, useEffect, useState } from "react";
import type { Clip } from "../../model";
import { sourceBlob } from "../../utils/media";
import { waveformPeaks } from "../../utils/timeline";

export const Waveform = memo(
  function Waveform({ clip }: { clip: Clip }) {
    const [bars, setBars] = useState<number[]>([]);
    useEffect(() => {
      if (!clip.audio) return;
      const controller = new AbortController();
      const { signal } = controller;
      async function draw() {
        const blob = await sourceBlob(clip, signal);
        const bytes = await blob.arrayBuffer();
        if (signal.aborted) return;
        const context = new OfflineAudioContext(1, 1, 16000);
        const buffer = await context.decodeAudioData(bytes);
        if (!signal.aborted) setBars(waveformPeaks(buffer.getChannelData(0)));
      }
      // A browser may support playback without supporting Web Audio decoding.
      draw().catch(() => {
        if (!signal.aborted) setBars([]);
      });
      return () => controller.abort();
    }, [clip]);
    return (
      <div className="wave" aria-hidden="true">
        {bars.map((peak, i) => (
          <i key={i} style={{ height: Math.max(5, peak * 100) + "%" }} />
        ))}
      </div>
    );
  },
  (previous, next) => previous.clip.url === next.clip.url,
);
