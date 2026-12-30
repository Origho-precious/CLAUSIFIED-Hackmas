import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowUpRight, ChevronRight, Upload, CirclePlay, X } from "lucide-react";
import "@fontsource-variable/inter";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "./style.css";
import santa from "../../public/santa.svg";
import overview from "../../demo/Walkthrough.mp4";
import { Comparison } from "./Comparison";
import { examples, type Example } from "./examples";

const LocalEditor = lazy(() => import("./LocalEditor"));

function Showcase() {
  const [local, setLocal] = useState(location.hash === "#try");
  useEffect(() => {
    const sync = () => {
      setLocal(location.hash === "#try");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const [active, setActive] = useState<Example>(examples[0]);
  const dialog = useRef<HTMLDialogElement>(null);
  const movie = useRef<HTMLVideoElement>(null);

  function watch() {
    document.querySelectorAll("main video").forEach((video) => (video as HTMLVideoElement).pause());
    dialog.current?.showModal();
    if (movie.current) {
      movie.current.currentTime = 0;
      void movie.current.play().catch(() => {
        /* Native controls remain available. */
      });
    }
  }
  return (
    <>
      <header className="border-b border-white/10 bg-[#151517]">
        <div className="wrap flex min-h-17 items-center justify-between">
          <div className="flex items-center gap-2 [font-family:'Barlow_Condensed'] text-[clamp(21px,5vw,30px)] font-extrabold italic">
            <img src={santa} alt="" className="size-8 sm:size-10" />
            CLAUSIFIED
          </div>
          <button
            onClick={watch}
            className="bg-coral flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-[#200e0c] transition hover:bg-[#ff9e94] sm:px-4"
          >
            <CirclePlay size={18} />
            Watch demo{" "}
            <span className="hidden border-l border-black/20 pl-2 font-mono text-xs sm:block">
              0:36
            </span>
          </button>
        </div>
      </header>
      {local ? (
        <Suspense fallback={<p className="wrap pt-6">Opening local editor…</p>}>
          <LocalEditor />
        </Suspense>
      ) : (
        <main className="wrap pb-10">
          <div className="flex flex-wrap items-center justify-between gap-5 py-5 sm:py-7">
            <div className="max-w-3xl">
              <div className="text-coral mb-3 font-mono text-xs font-bold tracking-[0.15em] uppercase">
                Hack-mas 2026 / Interactive demo
              </div>
              <h1 className="text-[clamp(28px,4.4vw,54px)] leading-[1.12] font-bold tracking-[-0.045em]">
                Did you catch <span className="text-coral whitespace-nowrap">frame 37?</span>
              </h1>
              <p className="mt-3 max-w-3xl leading-relaxed text-zinc-300">
                An email flashed for 42 milliseconds. Compare the fictional recording with the MP4
                that CLAUSIFIED redacted on a private Fly.io Sprite.
              </p>
            </div>
            <div className="space-y-2 max-sm:w-full">
              <a href="#try" className="primary w-full">
                <Upload size={18} />
                Try your own video
              </a>
              <p className="text-center text-xs text-zinc-400">Private · Runs in your browser</p>
            </div>
          </div>
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <aside className="lg:col-start-2 lg:row-start-1 lg:space-y-5">
              <div className="lg:rounded-2xl lg:border lg:border-white/10 lg:bg-[#19191d] lg:p-3">
                <h2 className="mb-2 text-sm font-semibold text-zinc-200 lg:px-2 lg:py-2">
                  Choose an example
                </h2>
                <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
                  {examples.map((item) => (
                    <button
                      key={item.id}
                      aria-pressed={active === item}
                      onClick={() => setActive(item)}
                      className="group aria-pressed:border-coral/60 aria-pressed:bg-coral/10 flex items-center gap-2 rounded-xl border border-white/10 bg-[#1d1d21] px-2 py-3 text-left transition hover:bg-white/10 max-lg:first:col-span-2 sm:gap-3 sm:px-3 lg:py-4"
                    >
                      <item.icon
                        size={19}
                        className="group-aria-pressed:text-coral shrink-0 text-zinc-400"
                      />
                      <span className="flex-1 text-[13px] leading-snug font-semibold sm:text-sm">
                        {item.label}
                        <span className="mt-1 hidden text-xs font-normal text-zinc-400 sm:block">
                          {item.detail}
                        </span>
                      </span>
                      <ChevronRight
                        size={16}
                        className="group-aria-pressed:text-coral hidden text-zinc-500 lg:block"
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div className="hidden lg:block">
                <About />
              </div>
            </aside>
            <div className="min-w-0 lg:col-start-1 lg:row-start-1">
              <Comparison key={active.id} example={active} />
            </div>
            <div className="lg:hidden">
              <About />
            </div>
          </div>
        </main>
      )}
      <dialog
        ref={dialog}
        aria-label="CLAUSIFIED in 36 seconds"
        className="m-auto w-[min(96vw,1200px)] rounded-xl border border-white/15 bg-[#19191d] text-white backdrop:bg-black/85"
        onClose={() => movie.current?.pause()}
      >
        <div className="flex items-center justify-between py-2 pr-2 pl-4 text-sm font-semibold">
          CLAUSIFIED in 36 seconds
          <button
            aria-label="Close demo"
            className="rounded-md p-2 hover:bg-white/10"
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        <video
          ref={movie}
          className="max-h-[80dvh] w-full bg-black"
          controls
          playsInline
          preload="none"
          src={overview}
          aria-label="Narrated demo with visible captions"
        />
      </dialog>
    </>
  );
}
function About() {
  return (
    <section className="rounded-2xl border border-white/10 p-5 text-sm leading-relaxed text-zinc-400">
      <h2 className="mb-2 font-semibold text-white">Behind the redactions</h2>
      <p>
        Watch the agent apply a saved privacy rule to a Box recording, find a spoken name with
        Deepgram and verify the finished MP4.
      </p>
      <p className="mt-3">
        These are real exports of fictional clips. Choose “Try your own video” to scan and mask a
        clip in your browser.
      </p>
      <a
        className="mt-4 inline-flex items-center gap-1.5 font-medium text-zinc-200 hover:underline"
        href="https://fly.io/hackmas/"
      >
        Fly.io Hack-mas <ArrowUpRight size={15} />
      </a>
    </section>
  );
}
createRoot(document.getElementById("root")!).render(<Showcase />);
