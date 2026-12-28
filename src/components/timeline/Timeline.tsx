import { timeAt } from "../../utils/motion";
import { Film, AudioLines, ScanLine } from "lucide-react";
import { type Clip, clock, style } from "../../model";
import { Filmstrip } from "./Filmstrip";
import { Waveform } from "./Waveform";

export function Timeline({
  clip,
  time,
  enabled,
  seek,
}: {
  clip: Clip;
  time: number;
  enabled: boolean[];
  seek: (t: number) => void;
}) {
  const pct = (t: number) => (100 * t) / clip.duration + "%";
  return (
    <section
      aria-label="Editing timeline"
      className="timeline mt-2.5 flex gap-4.5 overflow-hidden rounded-2xl border border-line bg-panel pt-4.75 pr-6.25 pb-5 pl-4.5 max-[680px]:rounded-xl"
    >
      <div className="lanes" aria-hidden="true">
        <ScanLine />
        <Film />
        <AudioLines />
      </div>
      <div className="tracks relative min-w-0 flex-1">
        <div className="ruler relative flex h-6 justify-between text-[11px] text-[#a8a8b6]">
          {Array.from({ length: 11 }, (_, i) => (
            <span key={i}>{clock((clip.duration * i) / 10)}</span>
          ))}
        </div>
        <div className="markers pointer-events-none relative mt-1.5 mb-2 h-2 rounded-md bg-[#28282d]">
          {clip.findings.map((f, i) => (
            <i
              key={i}
              style={{
                left: pct(f.start),
                width: pct(f.end - f.start),
                background: style(f).color,
                opacity: enabled[i] ? 1 : 0.2,
                ...(f.manual
                  ? {
                      height: "50%",
                      top: f.box ? "0" : "50%",
                      zIndex: 1,
                      minWidth: 4,
                      outline: "1px solid #fff8",
                    }
                  : {}),
              }}
            />
          ))}
          {clip.findings.map((f, i) =>
            f.keyframes?.map((point, index) => (
              <span
                aria-hidden="true"
                key={i + "-" + index}
                className="absolute top-0 z-2 size-1.5 -translate-x-1/2 -rotate-45 rounded-[1px] bg-emerald-100 shadow-sm"
                style={{ left: pct(timeAt(f, point.offset)), opacity: enabled[i] ? 1 : 0.2 }}
              />
            )),
          )}
        </div>
        <Filmstrip clip={clip} />
        <Waveform clip={clip} />
        <div className="playhead" style={{ left: pct(time) }} />
        <input
          aria-label="Seek video"
          type="range"
          value={time}
          min={0}
          max={clip.duration}
          step="any"
          aria-valuetext={clock(time)}
          onChange={(e) => seek(e.target.valueAsNumber)}
        />
      </div>
    </section>
  );
}
