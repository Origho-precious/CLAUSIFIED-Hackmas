import { BookLock, Shirt, CircleHelp, Plus } from "lucide-react";
import { IconButton } from "./ui/IconButton";
import { Switch } from "./ui/Switch";
import type { DialogName } from "./dialogs/StudioDialog";

type HeaderProps = {
  sweater: boolean;
  toggleSweater: () => void;
  open: (mode: DialogName) => void;
};

export function StudioHeader({ sweater, toggleSweater, open }: HeaderProps) {
  return (
    <header className="border-b border-[#29292c] bg-[#151517]">
      <div className="mx-auto flex h-18.5 w-[min(1416px,92%)] items-center justify-between max-[1350px]:w-[94%] max-[680px]:h-15 max-[680px]:w-[93%]">
        <div className="brand flex items-center gap-2.5 max-[680px]:gap-1.5">
          <img src="/santa.svg" alt="" />
          CLAUSIFIED
        </div>
        <div className="right flex items-center gap-5 max-[900px]:gap-3 max-[360px]:gap-2">
          <button
            className="min-h-9 text-[13px] font-medium text-[#d8d7e0]"
            type="button"
            aria-label="Privacy memory"
            title="Privacy memory"
            onClick={() => open("memory")}
          >
            <BookLock size={18} />
            <span className="max-[760px]:hidden">Memory</span>
          </button>
          <div className="knit flex items-center gap-2.5 text-[13px] font-medium text-[#c0bfc6] max-[680px]:gap-1.25">
            <Shirt />
            <span>Sweater mode</span>
            <Switch on={sweater} label="Sweater mode" toggle={toggleSweater} />
          </div>
          <span className="h-5.5 w-px bg-line max-[680px]:hidden" />
          <IconButton name="Studio help" click={() => open("help")}>
            <CircleHelp />
          </IconButton>
          <button className="btn" onClick={() => open("upload")}>
            <Plus />
            <span className="max-[410px]:sr-only">New video</span>
          </button>
        </div>
      </div>
    </header>
  );
}
