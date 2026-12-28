import { useRef, useState, type PointerEvent } from "react";
import { Move } from "lucide-react";
import type { Clip } from "../../model";
import {
  drawBox,
  moveBox,
  pointInFrame,
  validBox,
  defaultBox,
  type Box,
  type Point,
} from "../../utils/manual";

type Gesture = { start: Point; box: Box; moving: boolean; pointer: number };

export function MaskSurface({
  clip,
  box,
  onChange,
}: {
  clip: Clip;
  box: Box;
  onChange: (next: Box) => void;
}) {
  const gesture = useRef<Gesture | null>(null);
  const [message, announce] = useState("");
  const [x, y, w, h] = box;
  function point(e: PointerEvent<HTMLDivElement>) {
    return pointInFrame(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect(), clip);
  }
  function update(e: PointerEvent<HTMLDivElement>, finish: boolean) {
    const drag = gesture.current;
    if (!drag || drag.pointer !== e.pointerId) return;
    const end = point(e);
    const dx = end.x - drag.start.x;
    const dy = end.y - drag.start.y;
    if (drag.moving) {
      onChange(moveBox(drag.box, dx, dy, clip));
    } else {
      const next = drawBox(drag.start, end);
      if (next[2] >= 3 && next[3] >= 3) onChange(next);
      else if (finish) {
        const [left, top, width, height] = drag.box;
        onChange(moveBox(drag.box, end.x - left - width / 2, end.y - top - height / 2, clip));
      }
    }
    if (finish) gesture.current = null;
  }
  return (
    <div
      className="absolute inset-0 cursor-crosshair touch-none select-none [-webkit-user-select:none]"
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary || gesture.current) return;
        const moving = e.target instanceof Element && !!e.target.closest("button");
        gesture.current = {
          start: point(e),
          box: validBox(box, clip) ? box : defaultBox(clip),
          moving,
          pointer: e.pointerId,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => update(e, false)}
      onPointerUp={(e) => update(e, true)}
      onLostPointerCapture={(e) => {
        if (gesture.current?.pointer === e.pointerId) {
          onChange(gesture.current.box);
          gesture.current = null;
        }
      }}
    >
      {validBox(box, clip) && (
        <button
          type="button"
          className="absolute cursor-grab touch-none overflow-hidden border-2 border-[#ff847c] bg-[#ff6056]/30 text-white shadow-[0_0_0_1px_#0006] active:cursor-grabbing"
          style={{
            left: (x / clip.width) * 100 + "%",
            top: (y / clip.height) * 100 + "%",
            width: (w / clip.width) * 100 + "%",
            height: (h / clip.height) * 100 + "%",
            transform: "none",
          }}
          aria-label="Move mask with arrow keys. Hold Shift for larger steps."
          onKeyDown={(e) => {
            const direction = {
              ArrowLeft: [-1, 0],
              ArrowRight: [1, 0],
              ArrowUp: [0, -1],
              ArrowDown: [0, 1],
            }[e.key];
            if (!direction) return;
            e.preventDefault();
            const step = e.shiftKey ? 10 : 1;
            const moved = moveBox(box, direction[0] * step, direction[1] * step, clip);
            onChange(moved);
            announce(
              moved[0] === x && moved[1] === y
                ? "Frame edge reached"
                : "Mask moved " +
                    e.key.slice(5).toLowerCase() +
                    " by " +
                    step +
                    (step === 1 ? " pixel" : " pixels"),
            );
          }}
        >
          <Move className="pointer-events-none drop-shadow-md" />
        </button>
      )}
      <span aria-live="polite" className="sr-only">
        {message}
      </span>
    </div>
  );
}
