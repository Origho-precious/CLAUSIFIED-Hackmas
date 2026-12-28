import { useId } from "react";
import { AudioLines, FolderClosed } from "lucide-react";
export { BoxImport, BoxExport } from "./Box";

interface StatusProps {
  box: boolean;
  speech: boolean;
}
export function ConnectorStatus({ box, speech }: StatusProps) {
  return (
    <section
      aria-label="Sprite connectors"
      className="mb-5 rounded-xl border border-line bg-black/20 p-4"
    >
      <h2 className="mb-3 text-[14px]">Sprite connectors</h2>
      {(
        [
          ["Box", box, FolderClosed],
          ["Deepgram", speech, AudioLines],
        ] as const
      ).map(([provider, active, Icon]) => (
        <div className="flex items-center gap-2 py-1.5 text-[13px]" key={provider}>
          <Icon />
          {provider}
          <span className={active ? "ml-auto text-emerald-300" : "ml-auto text-zinc-400"}>
            {active ? "Configured" : "Unavailable"}
          </span>
        </div>
      ))}
      <div className="mt-2 text-[12px] leading-relaxed text-zinc-400">
        {(!box || !speech) &&
          "Grant this Sprite access in the Fly dashboard and reload the studio. "}
        Box saves require confirmation. Deepgram runs only when you select speech scanning.
      </div>
    </section>
  );
}
export function SpeechOption({
  enabled,
  checked,
  disabled,
  onChange,
}: {
  enabled: boolean;
  checked: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="mt-2 flex items-start gap-2">
      <input
        id={id}
        type="checkbox"
        disabled={!enabled || disabled}
        checked={enabled && checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-4 shrink-0 accent-red-400"
      />
      <label htmlFor={id} className={enabled ? "cursor-pointer" : "text-zinc-400"}>
        {enabled ? "Send audio to Deepgram to scan speech" : "Deepgram unavailable on this server"}
      </label>
    </div>
  );
}
