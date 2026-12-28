import { KeyRound, Mail, AudioLines, Phone, BadgeDollarSign, TextSearch } from "lucide-react";

export type MaskKeyframe = { offset: number; box: [number, number, number, number] };

export type Finding = {
  keyframes?: MaskKeyframe[];
  kind: string;
  manual?: boolean;
  seenAt?: number;
  protectFor?: Audience[];
  start: number;
  end: number;
  box?: [number, number, number, number];
};

export type Clip = {
  name: string;
  duration: number;
  width: number;
  height: number;
  findings: Finding[];
  audio: boolean;
  url: string;
  file?: File;
  demo?: "tracking" | "flash";
  visualScan?: { mode: "regular" | "adaptive"; extra: number; skipped: number };
  frameTimes?: number[];
};

export const audiences = ["Public", "Client", "Internal"] as const;

export type Audience = (typeof audiences)[number];

export function protect(f: Finding, a: Audience) {
  if (f.manual || f.protectFor?.includes(a)) return true;
  if (f.kind === "Saved phrase" || f.kind === "Spoken saved phrase") return !f.protectFor;
  if (a === "Internal")
    return !f.box || !["Revenue figure", "Email address", "Phone number"].includes(f.kind);
  if (a === "Client") return f.kind !== "Phone number";
  return true;
}

export function style(f: Finding) {
  if (!f.box) return { Icon: AudioLines, color: "#bb9bff" };
  switch (f.kind) {
    case "API key":
      return { Icon: KeyRound, color: "#ff786f" };
    case "Email address":
      return { Icon: Mail, color: "#78b7ff" };
    case "Phone number":
      return { Icon: Phone, color: "#ed93d3" };
    case "Revenue figure":
      return { Icon: BadgeDollarSign, color: "#ffc169" };
    default:
      return { Icon: TextSearch, color: "#73dcbd" };
  }
}

export function clock(t: number) {
  return [Math.floor(t / 60), Math.floor(t % 60)].map((n) => String(n).padStart(2, "0")).join(":");
}

export function findingRange(f: Finding) {
  if (f.seenAt !== undefined) return "Spotted at " + f.seenAt.toFixed(3) + "s";
  if (f.manual) return f.start.toFixed(2) + "s – " + f.end.toFixed(2) + "s";
  return clock(f.start) + " – " + clock(f.end);
}

export class SubjectLost extends Error {
  readonly loss: { frame: number; time: number; box: MaskKeyframe["box"] };
  constructor(loss: SubjectLost["loss"]) {
    super("Tracking needs a correction.");
    this.loss = loss;
  }
}

export async function send(
  endpoint: string,
  file: Blob,
  fields: Record<string, string>,
  signal?: AbortSignal,
  headers: Record<string, string> = {},
) {
  const body = new FormData();
  body.append("video", file, "clip");
  Object.entries(fields).forEach(([name, value]) => body.append(name, value));
  const res = await fetch("/api/" + endpoint, {
    method: "POST",
    headers: { ...headers, "X-Clausified": "studio" },
    body,
    signal,
  });
  if (!res.ok) {
    const msg = await res.json().catch(() => ({}));
    if (
      endpoint === "track" &&
      res.status === 422 &&
      msg.loss &&
      Number.isInteger(msg.loss.frame) &&
      Number.isFinite(msg.loss.time) &&
      Array.isArray(msg.loss.box) &&
      msg.loss.box.length === 4 &&
      msg.loss.box.every(Number.isInteger)
    ) {
      throw new SubjectLost(msg.loss);
    }
    throw new Error(
      typeof msg.detail === "string"
        ? msg.detail
        : "Processing failed. Check the video and try again.",
    );
  }
  return res;
}
