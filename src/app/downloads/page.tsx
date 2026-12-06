"use client";
import { useEffect, useRef, useState } from "react";
import { FileUp, HardDrive, Play } from "lucide-react";
import { useLibrary } from "@/lib/library";
import { usePlayer } from "@/lib/player";
import { TrackList } from "@/components/TrackList";
import { fmtBytes } from "@/lib/utils";
import Link from "next/link";

export default function DownloadsPage() {
  const lib = useLibrary();
  const player = usePlayer();
  const fileRef = useRef<HTMLInputElement>(null);
  const [quota, setQuota] = useState(0);

  useEffect(() => {
    document.title = "zeyadApp — Offline";
    navigator.storage?.estimate?.().then((e) => setQuota(e.quota || 0));
  }, []);

  const used = lib.storageUsed;
  const tracks = lib.downloads;

  return (
    <div className="hero-gradient min-h-screen">
      <div className="mx-auto max-w-6xl px-4 pt-6 md:px-8">
        <h1 className="text-2xl font-extrabold md:text-3xl">Offline music</h1>
        <p className="mt-1 max-w-2xl text-sm text-neutral-400">
          Songs saved here live inside your browser’s storage and play with <strong>no internet at all</strong> — open
          zeyadApp offline and everything below still works. You can also export any track back to your device as a
          regular audio file.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-2 rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-bold text-black transition-transform hover:scale-[1.03]"
          >
            <FileUp size={16} /> Import audio files
          </button>
          <Link
            href="/downloader"
            className="flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold text-neutral-200 hover:border-emerald-400 hover:text-emerald-400"
          >
            Download from a URL
          </Link>
          {tracks.length > 0 && (
            <button
              onClick={() => player.playTracks(tracks, 0, "Offline songs")}
              className="flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold text-neutral-200 hover:border-white/50"
            >
              <Play size={15} /> Play all
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="audio/*,.mp3,.ogg,.flac,.wav,.m4a,.opus"
            multiple
            hidden
            onChange={async (e) => {
              if (e.target.files?.length) {
                await lib.importFiles(e.target.files);
                e.target.value = "";
              }
            }}
          />
        </div>

        {/* storage bar */}
        <div className="mt-6 rounded-xl border border-white/10 bg-neutral-900/60 p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 font-semibold">
              <HardDrive size={16} /> Storage used by zeyadApp
            </span>
            <span className="text-neutral-400">{fmtBytes(used)}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-700">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all"
              style={{ width: `${Math.min(100, Math.max(2, (used / Math.max(quota, used, 1)) * 100))}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-neutral-500">
            {tracks.length} song{tracks.length === 1 ? "" : "s"} offline
            {quota ? ` · about ${(quota / 1024 / 1024 / 1024).toFixed(1)} GB available` : ""}
          </p>
        </div>

        <div className="mt-6">
          {tracks.length > 0 ? (
            <TrackList tracks={tracks} label="Offline songs" showAlbum />
          ) : (
            <div className="rounded-xl border border-dashed border-white/15 p-8 text-center">
              <p className="text-sm text-neutral-300">Nothing offline yet.</p>
              <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-neutral-500">
                Two ways to fill this library: hit “Save offline” from the ⋮ menu on any streaming track, or paste a
                direct audio URL in the Downloader. MP3, OGG, FLAC and WAV are supported.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
