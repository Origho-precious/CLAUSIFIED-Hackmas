import { useState } from "react";
import { send, SubjectLost, type Clip, type MaskKeyframe } from "../model";
import { sourceBlob } from "../utils/media";
import type { Box } from "../utils/manual";
import type { useMaskPath } from "./useMaskPath";
import { useMediaTask } from "./useMediaTask";
import type { usePathPreview } from "./usePathPreview";

type Path = ReturnType<typeof useMaskPath>;
type Suggestion = { points: MaskKeyframe[]; samples: number };
type Correction = { frame: number; box: Box };
type Recovery = Correction & { time: number; earlier: Correction[] };

export function useTracking(
  clip: Clip,
  span: { start: number; end: number },
  path: Path,
  preview: ReturnType<typeof usePathPreview>,
) {
  const task = useMediaTask();
  const [backup, setBackup] = useState<{
    points: MaskKeyframe[];
    moving: boolean;
    samples: number;
  }>();
  const [recovery, setRecovery] = useState<Recovery>();

  function start(corrections: Correction[] = []) {
    void task.run(async (signal) => {
      const file = await sourceBlob(clip, signal);
      const selection = JSON.stringify({
        ...span,
        box: path.points[0].box,
        limit: path.limit,
        corrections,
      });
      try {
        const response = await send("track", file, { selection }, signal);
        const { points, samples }: Suggestion = await response.json();
        if (signal.aborted) return;
        setRecovery(undefined);
        setBackup({ points: path.points, moving: path.moving, samples });
        path.replace(points, true);
        preview.togglePreview();
      } catch (err) {
        if (signal.aborted) return;
        if (!(err instanceof SubjectLost)) throw err;
        setRecovery({ ...err.loss, earlier: corrections });
        preview.seek(err.loss.time);
      }
    });
  }

  function restore() {
    if (!backup) return;
    path.replace(backup.points, backup.moving);
    setBackup(undefined);
  }

  function cancel() {
    setRecovery(undefined);
    task.clearError();
    preview.seek(span.start);
  }

  function retry() {
    if (!recovery) return;
    const { earlier, frame, box } = recovery;
    start([...earlier, { frame, box }]);
  }

  return {
    working: task.working,
    error: task.error,
    start,
    restore,
    samples: backup?.samples,
    recovery,
    cancel,
    retry,
    correct: (box: Box) => {
      if (recovery) setRecovery({ ...recovery, box });
    },
  };
}
