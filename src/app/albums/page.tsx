"use client";
import Link from "next/link";
import { useMemo } from "react";
import { allAlbums, albumTracks } from "@/lib/catalog";
import { CoverArt } from "@/components/CoverArt";
import { Play } from "lucide-react";
import { usePlayer } from "@/lib/player";

export default function AlbumsPage() {
  const albums = useMemo(() => allAlbums().sort((a, b) => b.trackIds.length - a.trackIds.length), []);
  const player = usePlayer();
  return (
    <div className="hero-gradient min-h-screen">
      <div className="mx-auto max-w-6xl px-4 pt-6 md:px-8">
        <h1 className="text-2xl font-extrabold md:text-3xl">Albums & collections</h1>
        <p className="mt-1 text-sm text-neutral-400">
          {albums.length} albums · all freely licensed or public domain
        </p>
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {albums.map((a) => (
            <Link
              key={a.id}
              href={`/albums/${a.id}`}
              className="group rounded-lg bg-neutral-900/60 p-3 transition-colors hover:bg-neutral-800"
            >
              <div className="relative">
                <CoverArt id={a.id} label={a.name} className="aspect-square w-full" />
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    player.playTracks(albumTracks(a.id), 0, a.name);
                  }}
                  className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-black opacity-0 shadow-lg transition-all hover:scale-105 group-hover:opacity-100"
                  aria-label={`Play ${a.name}`}
                >
                  <Play size={16} fill="currentColor" />
                </button>
              </div>
              <div className="mt-2 truncate text-sm font-medium">{a.name}</div>
              <div className="truncate text-xs text-neutral-400">
                {a.artist} · {a.trackIds.length} tracks
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
