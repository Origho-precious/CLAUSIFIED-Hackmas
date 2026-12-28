import { ScanSummary } from "./components/findings/ScanSummary";
import type { Draft } from "./utils/drafts";
import { useState } from "react";
import { StudioHeader } from "./components/StudioHeader";
import { StudioToolbar } from "./components/StudioToolbar";
import { StudioDialog, type DialogName } from "./components/dialogs/StudioDialog";
import { FindingsPanel } from "./components/findings/FindingsPanel";
import { EditBar } from "./components/manual/EditBar";
import { VideoPlayer } from "./components/player/VideoPlayer";
import { Timeline } from "./components/timeline/Timeline";
import { useConnectors } from "./hooks/useConnectors";
import { usePlayback } from "./hooks/usePlayback";
import { useReview } from "./hooks/useReview";
import type { Clip } from "./model";

export function Studio({ sample }: { sample: Clip }) {
  const [sweater, setSweater] = useState(false);
  const [mode, setMode] = useState<DialogName | null>(null);
  const connectors = useConnectors();
  const review = useReview(sample);
  const { clip, enabled, audience, original, showOriginal, selectAudience } = review;
  const playback = usePlayback(clip, mode !== null);

  function open(next: DialogName) {
    playback.video.current?.pause();
    setMode(next);
  }

  function load(next: Clip, edit = false, draft?: Draft) {
    review.reset(next, draft);
    playback.reset(next, draft?.playhead);
    if (edit) setMode("edit");
  }

  return (
    <div className={sweater ? "sweater" : ""}>
      <StudioHeader sweater={sweater} toggleSweater={() => setSweater(!sweater)} open={open} />
      <main className="mx-auto w-[min(1416px,92%)] max-[1350px]:w-[94%] max-[900px]:flex max-[900px]:flex-col max-[680px]:w-[93%]">
        <StudioToolbar
          clip={clip}
          audience={audience}
          selectAudience={selectAudience}
          onExport={() => open("export")}
        />
        {playback.error && <p role="alert">{playback.error}</p>}
        <div className="grid grid-cols-[minmax(0,1fr)_clamp(340px,27vw,402px)] gap-5 max-[1350px]:grid-cols-[minmax(0,1fr)_324px] max-[1350px]:gap-4 max-[1050px]:grid-cols-[minmax(0,1fr)_298px] max-[900px]:contents">
          <VideoPlayer
            clip={clip}
            playback={playback}
            enabled={enabled}
            original={original}
            showOriginal={showOriginal}
          />
          <FindingsPanel
            review={review}
            onJump={playback.jump}
            onEdit={(index) => {
              review.setChosen(index);
              open("edit");
            }}
          />
        </div>
        <EditBar review={review} playback={playback} open={open} />
        <Timeline
          key={clip.url}
          clip={clip}
          time={playback.time}
          seek={playback.seek}
          enabled={enabled}
        />
        <div className="order-4 pt-4.25 pb-6.5 text-center text-[12px] text-[#a5a5ad] [&_button]:ml-1 [&_button]:text-[#e1dfe8] [&_button]:underline [&_button]:underline-offset-3">
          <ScanSummary clip={clip} />{" "}
          {!clip.file && <button onClick={() => open("scanSample")}>Scan sample</button>}{" "}
          <button onClick={() => open("help")}>How it works</button>
        </div>
      </main>
      <StudioDialog
        mode={mode}
        onClose={() => setMode(null)}
        onLoad={load}
        connectors={connectors}
        sample={sample}
        review={review}
        playhead={playback.time}
        onJump={playback.jump}
        onInspect={(index) => {
          review.setTab("All");
          review.setChosen(index);
          showOriginal(false);
          playback.jump(clip.findings[index]);
        }}
      />
    </div>
  );
}
