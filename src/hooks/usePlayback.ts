import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Clip, Finding } from "../model";

export function usePlayback(clip: Clip, dialogOpen: boolean) {
  const video = useRef<HTMLVideoElement>(null);
  const player = useRef<HTMLDivElement>(null);
  const [time, setTime] = useState(clip.file ? 0 : 2);
  const [paused, setPaused] = useState(true);
  const [silent, setSilent] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [full, setFull] = useState(false);
  const [error, setError] = useState("");

  function seek(seconds: number) {
    if (!video.current) return;
    const next = Math.min(clip.duration, Math.max(0, seconds));
    video.current.currentTime = next;
    setTime(next);
  }

  function play() {
    const element = video.current;
    if (!element) return;
    if (element.paused) {
      void element
        .play()
        .catch(() => setError("Your browser could not play this recording. Try an H.264 MP4."));
    } else element.pause();
  }

  function jump(finding: Finding) {
    video.current?.pause();
    seek(finding.seenAt ?? finding.start + Math.min(0.45, (finding.end - finding.start) / 2));
  }

  function reset(next: Clip, start = next.file ? 0 : 2) {
    setPaused(true);
    setError("");
    setSpeed(1);
    setTime(start);
    if (next.url === clip.url && video.current) {
      video.current.playbackRate = 1;
      seek(start);
    }
  }

  function cycleSpeed() {
    if (!video.current) return;
    const next = speed === 2 ? 0.5 : speed + 0.5;
    video.current.playbackRate = next;
    setSpeed(next);
  }

  async function toggleFullscreen() {
    try {
      if (full) await document.exitFullscreen();
      else await player.current?.requestFullscreen();
    } catch {
      setError("Full screen is unavailable in this browser.");
    }
  }

  useEffect(() => {
    const update = () => setFull(document.fullscreenElement === player.current);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);

  useEffect(() => {
    if (paused) return;
    let frame = 0;
    function update() {
      setTime(video.current?.currentTime ?? 0);
      frame = requestAnimationFrame(update);
    }
    update();
    return () => cancelAnimationFrame(frame);
  }, [paused]);

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (
      dialogOpen ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      (event.target instanceof HTMLElement &&
        event.target.closest("input,textarea,button,select,a"))
    )
      return;
    if (event.code === "Space") {
      event.preventDefault();
      play();
    }
    if (event.code === "ArrowLeft" || event.code === "ArrowRight") {
      event.preventDefault();
      seek(time + (event.code === "ArrowLeft" ? -1 : 1));
    }
  });
  useEffect(() => {
    const handler = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return {
    video,
    player,
    time,
    paused,
    full,
    silent,
    speed,
    error,
    play,
    seek,
    jump,
    reset,
    cycleSpeed,
    toggleFullscreen,
    toggleSound: () => setSilent(!silent),
    videoEvents: {
      onPlay: () => setPaused(false),
      onPause: () => setPaused(true),
      onLoadedMetadata: () => seek(time),
      onEnded: () => setTime(clip.duration),
      onError: () => setError("Playback unavailable. Please use a browser-compatible MP4."),
      onClick: play,
    },
  };
}

export type Playback = ReturnType<typeof usePlayback>;
