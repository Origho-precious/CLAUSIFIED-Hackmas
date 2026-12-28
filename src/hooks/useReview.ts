import { useEffect, useMemo, useState } from "react";
import { type Audience, type Clip, type Finding, protect } from "../model";
import { changeManual, initialHistory, record, stepHistory, type Snapshot } from "../utils/manual";

export function useReview(sample: Clip) {
  const [source, setSource] = useState(sample);
  const [history, setHistory] = useState(() => initialHistory(sample.findings));
  const { present } = history;
  const { findings } = present;
  const clip = useMemo(() => ({ ...source, findings }), [source, findings]);
  const [original, showOriginal] = useState(false);
  const [tab, setTab] = useState("All");

  useEffect(
    () => () => {
      if (source.file) URL.revokeObjectURL(source.url);
    },
    [source],
  );

  function reset(next: Clip, snapshot?: Snapshot) {
    setSource(next);
    const clean = initialHistory(next.findings);
    if (snapshot) {
      const { chosen, audience, enabled } = snapshot;
      clean.present = { ...clean.present, chosen, audience, enabled };
    }
    setHistory(clean);
    setTab("All");
    showOriginal(false);
  }

  function commit(next: Snapshot) {
    setHistory(record(history, next));
    showOriginal(false);
  }

  function selectAudience(audience: Audience) {
    commit({ ...present, audience, enabled: findings.map((f) => protect(f, audience)) });
  }

  function toggleFinding(index: number) {
    commit({
      ...present,
      enabled: present.enabled.map((value, i) => (i === index ? !value : value)),
    });
  }

  function updateManual(index: number | undefined, edit?: Finding) {
    commit(changeManual(present, index, edit));
    setTab("All");
  }

  function travel(direction: "undo" | "redo") {
    setHistory((h) => stepHistory(h, direction));
    showOriginal(false);
    setTab("All");
  }

  return {
    ...present,
    clip,
    original,
    tab,
    reset,
    selectAudience,
    toggleFinding,
    protectAll: () => commit({ ...present, enabled: findings.map(() => true) }),
    showOriginal,
    setChosen: (chosen: number) => setHistory((h) => ({ ...h, present: { ...h.present, chosen } })),
    setTab,
    updateManual,
    travel,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
  };
}

export type Review = ReturnType<typeof useReview>;
