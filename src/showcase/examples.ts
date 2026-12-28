import { AudioLines, BookLock, ScanLine, KeyRound, Mail } from "lucide-react";
import original from "../../public/sample.mp4";
import flash from "../../public/flash-demo.mp4";
import walkthrough from "../../demo/exports/walkthrough.mp4";
import internal from "../../demo/exports/internal.mp4";
import pin from "../../demo/exports/pin.mp4";
import email from "../../demo/exports/email.mp4";

export const exportsByName = { walkthrough, internal, pin, email };

export const examples = [
  {
    id: "email",
    label: "One-frame email",
    detail: "Frame 37 · 42 ms",
    icon: Mail,
    original: flash,
    result: "email",
    start: 36.5 / 24,
    title: "One frame was enough.",
    hint: "Step through frames 36, 37 and 38. Only frame 37 shows the email. Switch to Protected to see the mask.",
    proof:
      "An extra OCR scan at 1.500 s caught the email. The mask extends across six frames around the flash.",
  },
  {
    id: "memory",
    label: "Privacy memory",
    detail: "Public vs. Internal",
    icon: BookLock,
    original: null,
    result: "walkthrough",
    start: 11,
    title: "One rule, two audiences.",
    hint: "I saved “Preview environment” once, then reloaded the studio and imported the video from Box. The rule hides the phrase for Public and Client. Switch to Internal to see the same frame.",
    proof:
      "Both versions mute the project name. The Internal preset leaves the saved phrase, email, revenue and phone number visible.",
  },
  {
    id: "speech",
    label: "Spoken name",
    detail: "Audio redaction",
    icon: AudioLines,
    original,
    result: "walkthrough",
    start: 9.35,
    title: "Hear what the screen left out.",
    hint: "Play the sentence in each version. CLAUSIFIED inferred “Snowfall” from the Deepgram transcript without a one-time prompt. Only the original says the name.",
    proof: "The exported audio is muted from 11.94 to 13.55 seconds.",
  },
  {
    id: "key",
    label: "API key",
    detail: "Screen text",
    icon: KeyRound,
    original,
    result: "walkthrough",
    start: 2,
    title: "Hide the key. Keep the region.",
    hint: "Switch to Protected to check the exported MP4. The API key disappears, but the region stays readable.",
    proof: "The Public version of the Box walkthrough has five masks and one mute.",
  },
  {
    id: "pin",
    label: "Moving PIN",
    detail: "Subject tracking",
    icon: ScanLine,
    original: null,
    result: "pin",
    start: 0,
    title: "One selection follows the PIN.",
    hint: "Press play to compare both cards. The mask follows the right-hand PIN through the turn while the account label stays visible.",
    proof: "3 tracking positions · 144 masked frames checked",
  },
] as const;
export type Example = (typeof examples)[number];

export function comparisonFor(example: Example, alternate: boolean) {
  if (example.id === "memory") {
    const clip = alternate ? "internal" : "walkthrough";
    return { clip, source: exportsByName[clip], labels: ["Public", "Internal"] } as const;
  }
  const clip = example.result;
  return {
    clip,
    source: alternate || !example.original ? exportsByName[clip] : example.original,
    labels: example.original ? ["Original", "Protected"] : null,
  } as const;
}
