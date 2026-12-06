"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo } from "react";
import { ArrowLeft, Download, Play, Shuffle } from "lucide-react";
import { albumTracks, getAlbum } from "@/lib/catalog";
import { usePlayer } from "@/lib/player";
import { useLibrary } from "@/lib/library";
import { CoverArt } from "@/components/CoverArt";
import { TrackList } from "@/components/TrackList";
import { fmtTime } from "@/lib/utils";
import { useToast } from "@/components/Toast";

export default function AlbumPage() {
  const { id } = useParams<{ id: string }>();
  const album = getAlbum(id);
  const tracks = useMemo(() => (album ? albumTracks(album.id) : []), [album]);
  const player = usePlayer();
  const lib = useLibrary();
  const { push } = useToast();

  if (!album) {
    return (
      <div className="mx-auto max-w-6xl px-4 pt-10 md:px-8">
        <p className="text-neutral-400">Album not found.</p>
        <Link href="/albums" className="mt-3 inline-block text-emerald-400 hover:underline">
          Back to albums
        </Link>
      </div>
    );
  }

  const total = tracks.reduce((s, t) => s + (t.duration || 0), 0);
  const mb = tracks.reduce((s, t) => s + (t.size || 0), 0);

  const downloadAll = async () => {
    push(`Saving ${tracks.length} tracks offline…`, "info");
    let ok = 0;
    for (const t of tracks) {
      const done = await lib.downloadTrack(t, { silent: true });
      if (done) ok++;
    }
    push(`Saved ${ok}/${tracks.length} tracks for offline playback`);
  };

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
            id={album.id}
            label={album.name}
            className="aspect-square w-40 shadow-2xl md:w-52"
            rounded="rounded-lg"
            showInitials={false}
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Album</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight md:text-4xl">{album.name}</h1>
            <p className="mt-2 text-sm text-neutral-400">
              {album.artist} · {tracks.length} tracks
              {total > 0 && ` · ${fmtTime(total)}`}
              {mb > 0 && ` · ${(mb / 1024 / 1024).toFixed(0)} MB`}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                onClick={() => player.playTracks(tracks, 0, album.name)}
                className="flex items-center gap-2 rounded-full bg-emerald-500 px-6 py-2.5 text-sm font-bold text-black transition-transform hover:scale-[1.03]"
              >
                <Play size={16} fill="currentColor" /> Play
              </button>
              <button
                onClick={() => player.playTracks(tracks, Math.floor(Math.random() * tracks.length), album.name)}
                className="flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold text-neutral-200 hover:border-white/50 hover:text-white"
              >
                <Shuffle size={16} /> Shuffle
              </button>
              <button
                onClick={downloadAll}
                className="flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold text-neutral-200 hover:border-emerald-400 hover:text-emerald-400"
                title="Save every track in this album for offline playback"
              >
                <Download size={16} /> Save offline
              </button>
            </div>
          </div>
        </div>

        <div className="mt-8">
          <TrackList tracks={tracks} label={album.name} />
        </div>
      </div>
    </div>
  );
}
