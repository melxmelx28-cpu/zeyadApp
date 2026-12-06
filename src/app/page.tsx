"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Download, FileDown, Heart, Play, Search as SearchIcon } from "lucide-react";
import { allAlbums, albumTracks, allTracks, getTrack } from "@/lib/catalog";
import type { AnyTrack } from "@/lib/types";
import { usePlayer, readRecents } from "@/lib/player";
import { useLibrary } from "@/lib/library";
import { CoverArt } from "@/components/CoverArt";
import { TrackList } from "@/components/TrackList";
import { shuffleArr } from "@/lib/utils";

const GREETINGS = ["Late night listening", "Good morning", "Good afternoon", "Good evening"] as const;

function greetingNow(): string {
  const h = new Date().getHours();
  if (h < 5) return GREETINGS[0];
  if (h < 12) return GREETINGS[1];
  if (h < 18) return GREETINGS[2];
  return GREETINGS[3];
}

export default function HomePage() {
  const player = usePlayer();
  const lib = useLibrary();
  const [recent, setRecent] = useState<AnyTrack[]>([]);
  const [fresh, setFresh] = useState<AnyTrack[]>([]);
  // Time-based text must be set after mount: the page is statically
  // prerendered, so computing it at render would mismatch the frozen HTML.
  const [greeting, setGreeting] = useState<string>("Welcome");
  useEffect(() => setGreeting(greetingNow()), []);

  useEffect(() => {
    const ids = readRecents();
    const resolved = ids
      .map((id) => (id.startsWith("d-") ? lib.downloads.find((d) => d.id === id) : getTrack(id)))
      .filter(Boolean)
      .slice(0, 8) as AnyTrack[];
    setRecent(resolved);
    setFresh(shuffleArr(allTracks()).slice(0, 10));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lib.downloads.length, lib.ready]);

  const albums = useMemo(() => allAlbums().filter((a) => a.trackIds.length >= 5), []);
  // Seeded shuffle: featured order must be identical during SSR and hydration.
  const featured = useMemo(() => shuffleArr(albums, "zeyadApp-featured").slice(0, 8), [albums]);

  const quickTiles = [
    { href: "/library?tab=favorites", label: "Favorites", icon: Heart, seed: "favorites" },
    { href: "/downloads", label: "Offline songs", icon: Download, seed: "offline" },
    { href: "/downloader", label: "Downloader", icon: FileDown, seed: "downloader" },
    { href: "/search", label: "Search music", icon: SearchIcon, seed: "search" },
  ];

  return (
    <div className="hero-gradient min-h-screen">
      <div className="mx-auto max-w-6xl px-4 pt-6 md:px-8">
        <h1 className="text-2xl font-extrabold tracking-tight text-white md:text-3xl">
          {greeting}
        </h1>
        <p className="mt-1 text-sm text-neutral-400">
          {lib.ready ? `${lib.downloads.length} offline song${lib.downloads.length === 1 ? "" : "s"} ready · ` : ""}
          Free music, no accounts, no payments.
        </p>

        {/* quick tiles */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {quickTiles.map(({ href, label, icon: Icon, seed }) => (
            <Link
              key={seed}
              href={href}
              className="flex items-center gap-3 overflow-hidden rounded-lg bg-white/[0.08] pr-2 transition-colors hover:bg-white/[0.15]"
            >
              <CoverArt id={seed} label={label} className="h-14 w-14" rounded="rounded-none" showInitials={false} />
              <span className="flex-1 truncate text-sm font-semibold">{label}</span>
              <span className="hidden h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-black sm:flex">
                <Icon size={15} />
              </span>
            </Link>
          ))}
        </div>

        {/* continue listening */}
        {recent.length > 0 && (
          <section className="mt-9">
            <h2 className="mb-3 text-lg font-bold">Continue listening</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {recent.map((t) => (
                <button
                  key={t.id}
                  onClick={() => player.playTracks([t], 0, "Recent")}
                  className="group rounded-lg bg-neutral-900/60 p-3 text-left transition-colors hover:bg-neutral-800"
                >
                  <div className="relative">
                    <CoverArt id={t.id} label={t.album || t.title} className="aspect-square w-full" />
                    <span className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-black opacity-0 shadow-lg transition-all group-hover:opacity-100">
                      <Play size={16} fill="currentColor" />
                    </span>
                  </div>
                  <div className="mt-2 truncate text-sm font-medium">{t.title}</div>
                  <div className="truncate text-xs text-neutral-400">{t.artist}</div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* featured albums */}
        <section className="mt-9">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold">Featured albums</h2>
            <Link href="/albums" className="text-sm text-neutral-400 hover:text-white hover:underline">
              Show all
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {featured.map((a) => (
              <Link
                key={a.id}
                href={`/albums/${a.id}`}
                className="group rounded-lg bg-neutral-900/60 p-3 transition-colors hover:bg-neutral-800"
              >
                <div className="relative">
                  <CoverArt id={a.id} label={a.name} className="aspect-square w-full" />
                  <span className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-black opacity-0 shadow-lg transition-all group-hover:opacity-100">
                    <Play size={16} fill="currentColor" />
                  </span>
                </div>
                <div className="mt-2 truncate text-sm font-medium">{a.name}</div>
                <div className="truncate text-xs text-neutral-400">
                  {a.artist} · {a.trackIds.length} tracks
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* fresh picks */}
        <section className="mt-9">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-bold">Fresh picks for you</h2>
            <button
              onClick={() => setFresh(shuffleArr(allTracks()).slice(0, 10))}
              className="rounded-full border border-white/15 px-3 py-1 text-xs text-neutral-300 hover:border-white/40 hover:text-white"
            >
              Shuffle picks
            </button>
          </div>
          <TrackList tracks={fresh} label="Fresh picks" />
        </section>
      </div>
    </div>
  );
}
