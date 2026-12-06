"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Heart,
  ListMusic,
  Maximize2,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { usePlayer, RepeatMode } from "@/lib/player";
import { useLibrary } from "@/lib/library";
import { fmtTime } from "@/lib/utils";
import { CoverArt } from "./CoverArt";
import { useToast } from "./Toast";

/* ---------------- Seek bar ---------------- */
function SeekBar({ big = false }: { big?: boolean }) {
  const player = usePlayer();
  const barRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<number | null>(null);

  const posFor = useCallback((clientX: number) => {
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect || !player.duration) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }, [player.duration]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (!player.duration) return;
    setDragging(posFor(e.clientX));
    const move = (ev: PointerEvent) => setDragging(posFor(ev.clientX));
    const up = (ev: PointerEvent) => {
      const p = posFor(ev.clientX);
      player.seek(p * player.duration);
      setDragging(null);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const t = dragging != null ? dragging : player.duration ? player.currentTime / player.duration : 0;
  const shown = dragging != null ? dragging * player.duration : player.currentTime;

  return (
    <div className="flex w-full items-center gap-2">
      <span className="w-10 text-right text-[11px] tabular-nums text-neutral-400">{fmtTime(shown)}</span>
      <div
        ref={barRef}
        onPointerDown={onPointerDown}
        className={`group relative flex-1 cursor-pointer rounded-full bg-neutral-700 ${big ? "h-1.5" : "h-1"}`}
        role="slider"
        aria-valuemin={0}
        aria-valuemax={player.duration || 0}
        aria-valuenow={player.currentTime}
        aria-label="Seek"
      >
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-neutral-400/50"
          style={{ width: player.duration ? `${Math.min(100, (player.buffered / player.duration) * 100)}%` : 0 }}
        />
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-emerald-400 group-hover:bg-emerald-300"
          style={{ width: `${t * 100}%` }}
        />
        <div
          className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white opacity-0 shadow transition-opacity group-hover:opacity-100"
          style={{ left: `${t * 100}%`, opacity: dragging != null ? 1 : undefined }}
        />
      </div>
      <span className="w-10 text-[11px] tabular-nums text-neutral-400">{fmtTime(player.duration)}</span>
    </div>
  );
}

/* ---------------- Controls ---------------- */
function Controls({ size = "md" }: { size?: "md" | "lg" }) {
  const player = usePlayer();
  const big = size === "lg";
  const iconBtn = `text-neutral-300 hover:text-white transition-colors ${big ? "p-2" : "p-1.5"}`;
  return (
    <div className={`flex items-center ${big ? "gap-4" : "gap-2"}`}>
      <button
        onClick={player.toggleShuffle}
        className={`${iconBtn} ${player.shuffle ? "text-emerald-400" : ""}`}
        aria-label="Shuffle"
        title="Shuffle"
      >
        <Shuffle size={big ? 22 : 17} />
      </button>
      <button onClick={player.prev} className={iconBtn} aria-label="Previous" title="Previous">
        <SkipBack size={big ? 26 : 19} fill="currentColor" />
      </button>
      <button
        onClick={player.toggle}
        className={`flex items-center justify-center rounded-full bg-white text-black transition-transform hover:scale-105 active:scale-95 ${
          big ? "h-14 w-14" : "h-9 w-9"
        }`}
        aria-label={player.playing ? "Pause" : "Play"}
      >
        {player.playing ? (
          <svg width={big ? 22 : 15} height={big ? 22 : 15} viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="4" width="4" height="16" rx="1" />
            <rect x="14" y="4" width="4" height="16" rx="1" />
          </svg>
        ) : (
          <svg width={big ? 22 : 15} height={big ? 22 : 15} viewBox="0 0 24 24" fill="currentColor" style={{ marginLeft: 2 }}>
            <path d="M7 4.5v15l13-7.5z" />
          </svg>
        )}
      </button>
      <button onClick={player.next} className={iconBtn} aria-label="Next" title="Next">
        <SkipForward size={big ? 26 : 19} fill="currentColor" />
      </button>
      <button
        onClick={player.cycleRepeat}
        className={`${iconBtn} ${player.repeat !== "off" ? "text-emerald-400" : ""}`}
        aria-label={`Repeat: ${player.repeat}`}
        title={`Repeat: ${player.repeat}`}
      >
        {player.repeat === "one" ? <Repeat1 size={big ? 22 : 17} /> : <Repeat size={big ? 22 : 17} />}
      </button>
    </div>
  );
}

/* ---------------- Queue drawer ---------------- */
function QueueDrawer({ onClose }: { onClose: () => void }) {
  const player = usePlayer();
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 py-3">
        <h3 className="text-sm font-bold uppercase tracking-wide text-neutral-300">
          Queue — {player.contextLabel || "Playback"}
        </h3>
        <button onClick={onClose} className="rounded-full p-1 text-neutral-400 hover:bg-white/10 hover:text-white" aria-label="Close queue">
          <X size={16} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {player.queue.length === 0 && <p className="px-3 py-6 text-sm text-neutral-500">Queue is empty.</p>}
        {player.queue.map((t, i) => (
          <div
            key={`${t.id}-${i}`}
            className={`group flex items-center gap-3 rounded-md px-2 py-1.5 ${i === player.qi ? "bg-white/10" : "hover:bg-white/5"}`}
          >
            <button onClick={() => player.jumpTo(i)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <CoverArt id={t.id} label={t.album || t.title} className="h-9 w-9" />
              <span className="min-w-0">
                <span className={`block truncate text-[13px] ${i === player.qi ? "text-emerald-400" : "text-white"}`}>{t.title}</span>
                <span className="block truncate text-[11px] text-neutral-400">{t.artist}</span>
              </span>
            </button>
            {i !== player.qi && (
              <button
                onClick={() => player.removeFromQueue(i)}
                className="p-1 text-neutral-500 opacity-0 hover:text-red-300 group-hover:opacity-100"
                aria-label="Remove from queue"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Player bar ---------------- */
export function PlayerBar() {
  const player = usePlayer();
  const lib = useLibrary();
  const { push } = useToast();
  const [expanded, setExpanded] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const t = player.current;
  const fav = t ? lib.isFavorite(t.id) : false;

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement)?.isContentEditable) return;
      if (e.code === "Space") {
        e.preventDefault();
        player.toggle();
      } else if (e.code === "ArrowRight" && e.shiftKey) player.next();
      else if (e.code === "ArrowLeft" && e.shiftKey) player.prev();
      else if (e.code === "ArrowRight") player.seek(player.currentTime + 5);
      else if (e.code === "ArrowLeft") player.seek(player.currentTime - 5);
      else if (e.code === "ArrowUp") { e.preventDefault(); player.setVolume(player.volume + 0.05); }
      else if (e.code === "ArrowDown") { e.preventDefault(); player.setVolume(player.volume - 0.05); }
      else if (e.key === "m" || e.key === "M") player.toggleMute();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [player]);

  if (!t) return null;

  return (
    <>
      {/* ---------- desktop bar ---------- */}
      <footer className="fixed bottom-0 left-0 right-0 z-[70] hidden border-t border-white/10 bg-neutral-950/95 backdrop-blur md:block">
        <div className="grid h-[84px] grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] items-center gap-4 px-4">
          {/* left: track info */}
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => setExpanded(true)} className="shrink-0" aria-label="Expand now playing">
              <CoverArt id={t.id} label={t.album || t.title} className="h-12 w-12" rounded="rounded-md" showInitials={false} />
            </button>
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-white">{t.title}</div>
              <div className="truncate text-xs text-neutral-400">{t.artist}</div>
            </div>
            <button
              onClick={() => lib.toggleFavorite(t)}
              className={`ml-2 shrink-0 p-1 ${fav ? "text-emerald-400" : "text-neutral-400 hover:text-white"}`}
              aria-label="Toggle favorite"
            >
              <Heart size={16} fill={fav ? "currentColor" : "none"} />
            </button>
          </div>

          {/* center: controls + seek */}
          <div className="flex flex-col items-center gap-1.5">
            <Controls />
            <SeekBar />
          </div>

          {/* right: queue, volume */}
          <div className="flex items-center justify-end gap-2">
            <button
              onClick={() => setQueueOpen((q) => !q)}
              className={`p-1.5 ${queueOpen ? "text-emerald-400" : "text-neutral-300 hover:text-white"}`}
              aria-label="Queue"
              title="Queue"
            >
              <ListMusic size={18} />
            </button>
            <button onClick={player.toggleMute} className="p-1.5 text-neutral-300 hover:text-white" aria-label="Mute" title="Mute (M)">
              {player.muted || player.volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={player.muted ? 0 : player.volume}
              onChange={(e) => player.setVolume(parseFloat(e.target.value))}
              className="volume-slider w-24"
              aria-label="Volume"
            />
          </div>
        </div>
      </footer>

      {/* ---------- mobile mini bar ---------- */}
      <div className="fixed bottom-[56px] left-0 right-0 z-[70] md:hidden">
        {t && (
          <div className="mx-2 mb-1 overflow-hidden rounded-xl border border-white/10 bg-neutral-900/95 shadow-lg backdrop-blur">
            <div
              className="flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left"
              onClick={() => setExpanded(true)}
            >
              <CoverArt id={t.id} label={t.album || t.title} className="h-10 w-10" showInitials={false} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-white">{t.title}</span>
                <span className="block truncate text-xs text-neutral-400">{t.artist}</span>
              </span>
              <span onClick={(e) => e.stopPropagation()} className="flex items-center">
                <button
                  onClick={player.toggle}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black"
                  aria-label={player.playing ? "Pause" : "Play"}
                >
                  {player.playing ? (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                      <rect x="6" y="4" width="4" height="16" rx="1" />
                      <rect x="14" y="4" width="4" height="16" rx="1" />
                    </svg>
                  ) : (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" style={{ marginLeft: 2 }}>
                      <path d="M7 4.5v15l13-7.5z" />
                    </svg>
                  )}
                </button>
                <button onClick={player.next} className="p-2 text-neutral-300" aria-label="Next">
                  <SkipForward size={18} fill="currentColor" />
                </button>
              </span>
            </div>
            <div className="h-[3px] w-full bg-neutral-700">
              <div
                className="h-full bg-emerald-400"
                style={{ width: player.duration ? `${(player.currentTime / player.duration) * 100}%` : "0%" }}
              />
            </div>
          </div>
        )}
      </div>

      {/* ---------- queue drawer (desktop right sheet) ---------- */}
      {queueOpen && (
        <>
          <div className="fixed inset-0 z-[85]" onClick={() => setQueueOpen(false)} />
          <aside className="fixed bottom-[84px] right-0 top-0 z-[86] w-[320px] border-l border-white/10 bg-neutral-900 shadow-2xl max-md:bottom-0 max-md:z-[115] max-md:w-[86vw]">
            <QueueDrawer onClose={() => setQueueOpen(false)} />
          </aside>
        </>
      )}

      {/* ---------- expanded now playing ---------- */}
      {expanded && (
        <div
          className="fixed inset-0 z-[100] flex flex-col items-center justify-between p-6 md:p-10"
          style={{
            background: "radial-gradient(120% 90% at 20% 0%, #1d2a1f 0%, #0b0b0e 55%, #060607 100%)",
          }}
        >
          <div className="flex w-full max-w-3xl items-center justify-between">
            <button
              onClick={() => setExpanded(false)}
              className="rounded-full p-2 text-neutral-300 hover:bg-white/10 hover:text-white"
              aria-label="Close now playing"
            >
              <ChevronDown size={22} />
            </button>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setQueueOpen((q) => !q)}
                className="rounded-full p-2 text-neutral-300 hover:bg-white/10 hover:text-white md:hidden"
                aria-label="Queue"
              >
                <ListMusic size={20} />
              </button>
              <button
                onClick={async () => {
                  if (!t) return;
                  if (t.id.startsWith("d-")) {
                    const dl = lib.downloads.find((d) => d.id === t.id);
                    if (dl) await lib.saveToDevice(dl);
                  } else {
                    await lib.downloadTrack(t);
                    push("Saved for offline playback");
                  }
                }}
                className="rounded-full p-2 text-neutral-300 hover:bg-white/10 hover:text-white"
                aria-label="Download"
                title={t.id.startsWith("d-") ? "Export to device" : "Save offline"}
              >
                <Maximize2 size={20} className="hidden" />
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" />
                </svg>
              </button>
            </div>
          </div>

          <div className="flex w-full max-w-sm flex-col items-center gap-6">
            <CoverArt
              id={t.id}
              label={t.album || t.title}
              className="aspect-square w-full max-w-[320px] shadow-2xl"
              rounded="rounded-xl"
              showInitials={false}
            />
            <div className="w-full text-center">
              <h2 className="truncate text-xl font-bold text-white md:text-2xl">{t.title}</h2>
              <p className="mt-1 truncate text-sm text-neutral-400">{t.artist}</p>
              <p className="mt-0.5 truncate text-xs text-neutral-500">{t.album}</p>
            </div>
            <div className="w-full">
              <SeekBar big />
            </div>
            <div className="flex items-center gap-6">
              <Controls size="lg" />
            </div>
            <button
              onClick={() => lib.toggleFavorite(t)}
              className={`flex items-center gap-2 text-sm ${fav ? "text-emerald-400" : "text-neutral-400 hover:text-white"}`}
            >
              <Heart size={18} fill={fav ? "currentColor" : "none"} /> {fav ? "In Favorites" : "Add to Favorites"}
            </button>
          </div>

          <p className="text-[11px] text-neutral-500">{t.license ? `Licensed: ${t.license}` : "zeyadApp — free music"}</p>

          {queueOpen && (
            <div className="absolute inset-y-0 right-0 w-[320px] border-l border-white/10 bg-neutral-900/95 shadow-2xl max-md:w-[86vw]">
              <QueueDrawer onClose={() => setQueueOpen(false)} />
            </div>
          )}
        </div>
      )}
    </>
  );
}
