import {
  ArrowUpFromLine,
  BriefcaseBusiness,
  ChevronDown,
  FileVideo,
  Globe2,
  Users,
} from "lucide-react";
import { audiences, type Audience, type Clip } from "../model";

const audienceIcons = { Public: Globe2, Client: BriefcaseBusiness, Internal: Users };

type ToolbarProps = {
  clip: Clip;
  audience: Audience;
  selectAudience: (audience: Audience) => void;
  onExport: () => void;
};

export function StudioToolbar({ clip, audience, selectAudience, onExport }: ToolbarProps) {
  const AudienceIcon = audienceIcons[audience];
  return (
    <div className="flex items-center justify-between gap-4 pt-7 pb-5.75 max-[900px]:pt-5 max-[900px]:pb-4 max-[680px]:flex-col max-[680px]:items-stretch max-[680px]:gap-3.25">
      <div className="file flex min-w-0 items-center gap-3 max-[900px]:gap-2">
        <FileVideo />
        <h1 title={clip.name}>{clip.name}</h1>
        {!clip.file && <span className="tag">Sample</span>}
      </div>
      <div className="flex items-center gap-3 max-[900px]:gap-2 max-[680px]:justify-between">
        <div className="audience relative flex items-center">
          <AudienceIcon />
          <span>{audience}</span>
          <ChevronDown />
          <select
            aria-label="Audience"
            value={audience}
            onChange={(e) => selectAudience(e.target.value as Audience)}
          >
            {audiences.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </div>
        <button className="btn primary" onClick={onExport}>
          <ArrowUpFromLine />
          Export video
        </button>
      </div>
    </div>
  );
}
