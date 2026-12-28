import { useId } from "react";
import type { Clip } from "../../model";
import { defaultBox, type Box } from "../../utils/manual";

export const numericStyle =
  "mt-1.5 block h-9 w-full min-w-0 rounded-lg border border-[#42424a] bg-[#141417] px-2 text-[13px] text-white tabular-nums";

export function MaskFields({
  clip,
  box,
  onChange,
}: {
  clip: Clip;
  box: Box;
  onChange: (value: Box) => void;
}) {
  const id = useId();
  return (
    <>
      <div className="mb-2 flex items-center gap-3 text-[12px]">
        <span className="mr-auto text-zinc-400">Position in pixels</span>
        <button type="button" onClick={() => onChange([0, 0, clip.width, clip.height])}>
          Full frame
        </button>
        <button type="button" onClick={() => onChange(defaultBox(clip))}>
          Center
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {["Left", "Top", "Width", "Height"].map((field, i) => (
          <label className="min-w-0 text-zinc-300" key={field} htmlFor={id + i}>
            {field}
            <input
              type="number"
              id={id + i}
              className={numericStyle}
              required
              min={i < 2 ? 0 : 1}
              max={i % 2 ? clip.height : clip.width}
              value={Number.isFinite(box[i]) ? box[i] : ""}
              onChange={(e) => {
                const next: Box = [...box];
                next[i] = e.target.valueAsNumber;
                onChange(next);
              }}
            />
          </label>
        ))}
      </div>
    </>
  );
}
