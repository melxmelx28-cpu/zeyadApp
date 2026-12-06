"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Globe, Play, Search as SearchIcon, X } from "lucide-react";
import { searchCatalog } from "@/lib/catalog";
import type { CatalogTrack } from "@/lib/types";
import { usePlayer } from "@/lib/player";
import { useLibrary } from "@/lib/library";
import { CoverArt } from "@/components/CoverArt";
import { TrackList } from "@/components/TrackList";
import { fmtTime } from "@/lib/utils";
import { useToast } from "@/components/Toast";

export default function SearchPage() {
  const player = usePlayer();
  const lib = useLibrary();
  const { push } = useToast();
  const [q, setQ] = useState("");
  const [onlineQ, setOnlineQ] = useState("");
  const [discovered, setDiscovered] = useState<CatalogTrack[]>([]);
  const [searching, setSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const { tracks, albums } = useMemo(() => searchCatalog(q), [q]);
  const top = tracks[0];

  const searchOnline = async () => {
    const query = (q || onlineQ).trim();
    if (!query) {
      push("Type something to search Commons", "info");
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(`/api/discover?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (data.error) {
        push("Commons search is unavailable right now — try again later", "error");
        return;
      }
      setDiscovered(data.tracks as CatalogTrack[]);
      setOnlineQ(query);
      if (!data.tracks.length) push("No free tracks found for that search", "info");
      else push(`Found ${data.tracks.length} free tracks online`);
    } catch {
      push("Online search failed — check your connection", "error");
    } finally {
      setSearching(false);
    }
  };

  const genreChips = ["Classical", "Jazz", "Piano", "Guitar", "Folk", "Choral", "Ambient", "March", "World", "Electronic"];

  return (
    <div className="hero-gradient min-h-screen">
      <div className="mx-auto max-w-6xl px-4 pt-6 md:px-8">
        <div className="relative">
          <SearchIcon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search songs, artists, albums, genres…"
            className="w-full rounded-full border border-white/10 bg-white/[0.08] py-3 pl-11 pr-10 text-sm outline-none transition-colors placeholder:text-neutral-500 focus:border-emerald-400/60 focus:bg-white/[0.12]"
            autoFocus
            aria-label="Search"
          />
          {q && (
            <button
              onClick={() => setQ("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-neutral-400 hover:text-white"
              aria-label="Clear"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* genre chips */}
        <div className="mt-3 flex flex-wrap gap-2">
          {genreChips.map((g) => (
            <button
              key={g}
              onClick={() => setQ(g)}
              className="rounded-full bg-white/[0.08] px-3 py-1.5 text-xs font-medium text-neutral-300 transition-colors hover:bg-white/[0.18] hover:text-white"
            >
              {g}
            </button>
          ))}
        </div>

        {!q && (
          <p className="mt-10 text-sm text-neutral-400">
            Start typing to search the built-in library — or hit “Search Commons” any time to search the free
            Wikimedia Commons archive live.
          </p>
        )}

        {q && top && (
          <section className="mt-8">
            <h2 className="mb-3 text-lg font-bold">Top result</h2>
            <button
              onClick={() => player.playTracks([top, ...tracks.slice(1)], 0, `Search: ${q}`)}
              className="group flex w-full items-center gap-4 rounded-xl bg-neutral-900/70 p-4 text-left transition-colors hover:bg-neutral-800"
            >
              <CoverArt id={top.id} label={top.album || top.title} className="h-20 w-20 md:h-24 md:w-24" rounded="rounded-lg" />
              <div className="min-w-0">
                <div className="truncate text-lg font-bold">{top.title}</div>
                <div className="truncate text-sm text-neutral-400">
                  Song · {top.artist || "Unknown"} {top.album ? `· ${top.album}` : ""}
                </div>
              </div>
              <span className="ml-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-black opacity-0 transition-opacity group-hover:opacity-100">
                <Play size={18} fill="currentColor" />
              </span>
            </button>
          </section>
        )}

        {q && tracks.length > 1 && (
          <section className="mt-8">
            <h2 className="mb-2 text-lg font-bold">Songs</h2>
            <TrackList tracks={tracks} label={`Search: ${q}`} />
          </section>
        )}

        {q && albums.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 text-lg font-bold">Albums</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {albums.map((a) => (
                <Link
                  key={a.id}
                  href={`/albums/${a.id}`}
                  className="group rounded-lg bg-neutral-900/60 p-3 transition-colors hover:bg-neutral-800"
                >
                  <div className="relative">
                    <CoverArt id={a.id} label={a.name} className="aspect-square w-full" />
                    <span className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-black opacity-0 transition-all group-hover:opacity-100">
                      <Play size={16} fill="currentColor" />
                    </span>
                  </div>
                  <div className="mt-2 truncate text-sm font-medium">{a.name}</div>
                  <div className="truncate text-xs text-neutral-400">{a.artist}</div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {q && tracks.length === 0 && !albums.length && (
          <p className="mt-10 text-sm text-neutral-400">
            No matches in the built-in library. Try the live search below.
          </p>
        )}

        {/* online discover */}
        <section className="mt-12 rounded-2xl border border-white/10 bg-neutral-900/50 p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                <Globe size={20} />
              </span>
              <div>
                <h2 className="text-base font-bold">Find more free music online</h2>
                <p className="text-xs text-neutral-400">
                  Live search of Wikimedia Commons — millions of CC & public-domain recordings, streamed and downloadable.
                </p>
              </div>
            </div>
            <button
              onClick={searchOnline}
              disabled={searching}
              className="flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-2 text-sm font-bold text-black transition-transform hover:scale-[1.03] disabled:opacity-60"
            >
              {searching ? "Searching…" : "Search Commons"}
            </button>
          </div>

          {discovered.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs text-neutral-500">
                Results for “{onlineQ}” — tap play to stream, use the download button to save offline.
              </p>
              <div className="divide-y divide-white/5">
                {discovered.map((t, i) => {
                  const dlState = lib.downloadState[t.id];
                  const hasIt = lib.downloads.some((d) => d.sourceUrl === t.url);
                  return (
                    <div key={t.id} className="flex items-center gap-3 py-2">
                      <button
                        onClick={() => player.playTracks(discovered, i, `Commons: ${onlineQ}`)}
                        className="shrink-0"
                        aria-label={`Play ${t.title}`}
                      >
                        <CoverArt id={t.id} label={t.title} className="h-10 w-10" showInitials={false} />
                      </button>
                      <button
                        onClick={() => player.playTracks(discovered, i, `Commons: ${onlineQ}`)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className={`truncate text-sm ${player.isCurrent(t) ? "text-emerald-400" : ""}`}>{t.title}</div>
                        <div className="truncate text-xs text-neutral-400">
                          {t.artist || "Unknown artist"} · {fmtTime(t.duration)} · {t.license}
                        </div>
                      </button>
                      <button
                        onClick={async () => {
                          const ok = await lib.downloadTrack(t);
                          if (ok) push("Saved for offline playback");
                        }}
                        disabled={dlState?.status === "downloading" || hasIt}
                        className="flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs text-neutral-200 transition-colors hover:border-emerald-400 hover:text-emerald-400 disabled:opacity-50"
                      >
                        <Download size={13} />
                        {hasIt ? "Saved" : dlState?.status === "downloading" ? `${dlState.progress}%` : "Offline"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
