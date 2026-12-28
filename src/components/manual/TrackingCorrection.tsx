import { Crosshair } from "lucide-react";
import type { Clip } from "../../model";
import type { useTracking } from "../../hooks/useTracking";
import { validBox } from "../../utils/manual";
import { MaskFields } from "./MaskFields";

type Props = { clip: Clip; tracking: ReturnType<typeof useTracking>; failed: boolean };

export function TrackingCorrection({ clip, tracking, failed }: Props) {
  const { recovery, correct, retry, cancel } = tracking;
  if (!recovery) return null;
  const valid = validBox(recovery.box, clip);
  return (
    <div className="mt-4">
      <MaskFields clip={clip} box={recovery.box} onChange={correct} />
      {!valid && <p role="alert">Draw a box inside this frame using whole pixels.</p>}
      <div className="mt-3 flex items-center gap-4">
        <button
          type="button"
          className="text-[13px] whitespace-nowrap text-zinc-300"
          onClick={cancel}
        >
          Keep original path
        </button>
        <button type="button" className="btn primary" disabled={failed || !valid} onClick={retry}>
          <Crosshair />
          Retry tracking
        </button>
      </div>
    </div>
  );
}
