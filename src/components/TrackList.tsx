"use client";
import { usePlayer } from "@/lib/player";
import type { AnyTrack } from "@/lib/types";
import { TrackRow } from "./TrackRow";

export function TrackList({
  tracks,
  label = "",
  showAlbum = true,
  playlistId,
  queueView = false,
}: {
  tracks: AnyTrack[];
  label?: string;
  showAlbum?: boolean;
  playlistId?: string;
  queueView?: boolean;
}) {
  const player = usePlayer();
  return (
    <div>
      <div className="hidden grid-cols-[2rem_2.75rem_minmax(0,2.2fr)_minmax(0,1.4fr)_auto] gap-3 border-b border-white/10 px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-400 md:grid">
        <span>#</span>
        <span />
        <span>Title</span>
        <span>Album</span>
        <span className="w-24 text-right">
          <ClockGlyph />
        </span>
      </div>
      <div className="pb-2 pt-1">
        {tracks.map((t, i) => (
          <TrackRow
            key={`${t.id}-${i}`}
            track={t}
            index={queueView ? undefined : i}
            onPlay={() =>
              player.playTracks(
                tracks,
                i,
                label || (queueView ? "Queue" : undefined)
              )
            }
            showAlbum={showAlbum}
            playlistId={playlistId}
            queueIdx={queueView ? i : undefined}
          />
        ))}
      </div>
    </div>
  );
}

const ClockGlyph = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="inline" aria-hidden>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 3" />
  </svg>
);
