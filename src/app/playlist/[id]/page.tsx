"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Pencil, Play, Shuffle, Trash2 } from "lucide-react";
import { useLibrary } from "@/lib/library";
import { usePlayer } from "@/lib/player";
import { CoverArt } from "@/components/CoverArt";
import { TrackList } from "@/components/TrackList";
import type { AnyTrack } from "@/lib/types";

export default function PlaylistPage() {
  const { id } = useParams<{ id: string }>();
  const lib = useLibrary();
  const player = usePlayer();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState("");

  const pl = lib.playlists.find((p) => p.id === id);
  if (!pl) {
    return (
      <div className="mx-auto max-w-6xl px-4 pt-10 md:px-8">
        <p className="text-neutral-400">Playlist not found (it may have been deleted).</p>
        <Link href="/library" className="mt-3 inline-block text-emerald-400 hover:underline">
          Back to library
        </Link>
      </div>
    );
  }

  const tracks: AnyTrack[] = pl.items
    .map((item) => lib.resolve(item.id, item.snapshot))
    .filter(Boolean) as AnyTrack[];

  return (
    <div className="hero-gradient min-h-screen">
      <div className="mx-auto max-w-6xl px-4 pt-4 md:px-8">
        <button
          onClick={() => history.back()}
          className="mb-4 flex items-center gap-1.5 text-sm text-neutral-400 hover:text-white"
        >
          <ArrowLeft size={16} /> Back
        </button>

        <div className="flex flex-col items-start gap-5 md:flex-row md:items-end">
          <CoverArt
            id={pl.id}
            label={pl.name}
            className="aspect-square w-40 shadow-2xl md:w-52"
            rounded="rounded-lg"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Playlist</p>
            {renaming ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await lib.renamePlaylist(pl.id, name.trim() || pl.name);
                  setRenaming(false);
                }}
                className="mt-1 flex gap-2"
              >
                <input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="rounded-md border border-white/20 bg-black/40 px-3 py-1.5 text-xl font-bold outline-none focus:border-emerald-400"
                />
                <button type="submit" className="rounded-full bg-emerald-500 px-4 py-1.5 text-sm font-bold text-black">
                  Save
                </button>
              </form>
            ) : (
              <h1 className="mt-1 text-3xl font-extrabold tracking-tight md:text-4xl">{pl.name}</h1>
            )}
            <p className="mt-2 text-sm text-neutral-400">
              {tracks.length} song{tracks.length === 1 ? "" : "s"} · {pl.description || "Made in zeyadApp"}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                onClick={() => tracks.length && player.playTracks(tracks, 0, pl.name)}
                disabled={!tracks.length}
                className="flex items-center gap-2 rounded-full bg-emerald-500 px-6 py-2.5 text-sm font-bold text-black transition-transform hover:scale-[1.03] disabled:opacity-50"
              >
                <Play size={16} fill="currentColor" /> Play
              </button>
              <button
                onClick={() => tracks.length && player.playTracks(tracks, Math.floor(Math.random() * tracks.length), pl.name)}
                disabled={!tracks.length}
                className="flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold text-neutral-200 hover:border-white/50 disabled:opacity-50"
              >
                <Shuffle size={16} /> Shuffle
              </button>
              <button
                onClick={() => {
                  setName(pl.name);
                  setRenaming(true);
                }}
                className="flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold text-neutral-200 hover:border-white/50"
              >
                <Pencil size={15} /> Rename
              </button>
              <button
                onClick={async () => {
                  if (window.confirm(`Delete playlist “${pl.name}”?`)) {
                    await lib.deletePlaylist(pl.id);
                    window.location.href = "/library";
                  }
                }}
                className="flex items-center gap-2 rounded-full border border-red-400/30 px-5 py-2.5 text-sm font-semibold text-red-300 hover:border-red-400/70"
              >
                <Trash2 size={15} /> Delete
              </button>
            </div>
          </div>
        </div>

        <div className="mt-8">
          {tracks.length > 0 ? (
            <TrackList tracks={tracks} label={pl.name} playlistId={pl.id} />
          ) : (
            <p className="text-sm text-neutral-400">
              This playlist is empty. Find a song in Search or Albums, open its ⋮ menu and choose “Add to playlist”.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
