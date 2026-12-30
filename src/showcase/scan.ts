import { createWorker, OEM, PSM } from "tesseract.js";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import corePath from "tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url";
import { classify, collect, paddedBox, samples, type Mask } from "./masks";
import { openVideo, type Job } from "./video";

export async function scan(file: File, phrase: string, { signal, update }: Job) {
  const video = await openVideo(file);
  try {
    signal.throwIfAborted();
    const worker = await createWorker("eng", OEM.LSTM_ONLY, {
      workerPath,
      corePath,
      langPath: "/assets",
      workerBlobURL: false,
      cacheMethod: "none",
      errorHandler: () => {
        /* Handle the rejected job in the editor. */
      },
    });

    try {
      signal.throwIfAborted();
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.SPARSE_TEXT,
        user_defined_dpi: "200",
      });
      const masks: Mask[] = [];
      const times = samples(video.duration);
      let i = 0;
      for await (const frame of video.sink.canvasesAtTimestamps(
        times.map((t) => video.start + t),
      )) {
        signal.throwIfAborted();
        const at = times[i++];
        update("Scanning frame " + i + " of " + times.length);
        if (!frame) continue;
        const { data } = await worker.recognize(frame.canvas, {}, { blocks: true });
        signal.throwIfAborted();
        for (const block of data.blocks ?? [])
          for (const paragraph of block.paragraphs)
            for (const line of paragraph.lines) {
              const kind = classify(line.text, phrase);
              if (!kind) continue;
              const { x0, y0, x1, y1 } = line.bbox;
              collect(masks, {
                kind,
                at,
                box: paddedBox([x0, y0, x1 - x0, y1 - y0], video.width, video.height),
              });
            }
      }
      return masks;
    } finally {
      await worker.terminate();
    }
  } finally {
    video.input.dispose();
  }
}
