import type { Connectors } from "../../hooks/useConnectors";
import { ConnectorStatus } from "../../integrations";

export function HelpPanel({ box, speech }: Connectors) {
  return (
    <>
      <ConnectorStatus box={box} speech={speech} />
      <p>
        Choose a finding to jump to it. Compare the source and protected preview, then render a
        separate MP4 with opaque masks and muted audio intervals.
      </p>
      <p>
        Use Previous frame and Next frame to pause and inspect a turn when frame timestamps are
        available. Pause on a missed detail. Add mask lets you draw a rectangle. Add mute silences a
        time range. Use the pencil to adjust or remove your edits. Undo and Redo work until you load
        another video or reload the page. Draft saves a copy of the edit decisions in this browser.
        To resume a saved upload, reselect the original file.
      </p>
      <p>
        Draw around a distinctive detail at the start and choose Track subject. Check coverage
        before saving. Tracking can drift when details change size, disappear or overlap. To
        position the mask yourself, choose Moving. Set its end position, then scrub and drag to add
        intermediate keyframes. Preview the path to check coverage.
      </p>
      <p>
        Public enables every mask. Client reveals phone numbers. Internal also reveals email
        addresses and revenue. Changing audience resets individual switches.
      </p>
      <p>
        Memory applies saved names and aliases to new scans. Public always hides these matches. A
        built-in protection or one-time phrase can also hide a match. With speech scanning, “the
        project is called” flags the next name across the clip without saving it.
      </p>
      <p>
        The sample has five preset edits. Scans check one frame per second plus up to 24 extra
        frames between changes. Select a “Spotted at” finding to inspect the exact moment. Short
        flashes, motion and unfamiliar formats can escape detection. Watch your export before
        sharing.
      </p>
      <p>
        Export lists unprotected findings. Choose Review to jump back, Protect all to enable every
        edit, or confirm intentional exposures. The report records edit categories and times. A
        passing check confirms mask interiors on every covered frame. Review for tracking drift and
        missed details.
      </p>
      <p>Sweater mode decorates the studio. Exports always use solid black masks.</p>
      <p>Space plays or pauses. Arrow keys step one second when focus is outside the controls.</p>
    </>
  );
}
