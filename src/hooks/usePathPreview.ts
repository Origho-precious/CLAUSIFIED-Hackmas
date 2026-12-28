import { useEffect, useRef, useState, type RefObject } from "react";

export function usePathPreview(
  video: RefObject<HTMLVideoElement | null>,
  start: number,
  end: number,
) {
  const [time, setTime] = useState(start);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const pending = useRef(false);
  // End is exclusive. Keep the editor on the last visible frame at a scene cut.
  const frameTime = time === end && start < end ? Math.max(start, end - 0.001) : time;

  function seek(next: number) {
    pending.current = false;
    video.current?.pause();
    setPlaying(false);
    setTime(next);
  }

  function togglePreview() {
    const element = video.current;
    if (!element) return;
    if (playing) {
      seek(element.currentTime);
      return;
    }
    element.currentTime = start;
    pending.current = true;
    setTime(start);
    setPlaying(true);
    void element.play().catch(() => {
      if (pending.current) {
        setPlaying(false);
        setFailed(true);
      }
    });
  }

  useEffect(() => {
    const element = video.current;
    if (!playing && element && element.readyState >= 1) element.currentTime = frameTime;
  }, [video, frameTime, playing]);

  useEffect(() => {
    if (!playing) return;
    let id = 0;
    function update() {
      const element = video.current;
      if (!element) return;
      if (element.ended || element.currentTime >= end) {
        element.pause();
        setPlaying(false);
        setTime(end);
        return;
      }
      setTime(element.currentTime);
      id = requestAnimationFrame(update);
    }
    id = requestAnimationFrame(update);
    return () => cancelAnimationFrame(id);
  }, [video, playing, end]);
  return { time, frameTime, playing, seek, togglePreview, failed };
}
