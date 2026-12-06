"use client";
import { catalog } from "@/lib/catalog";

export default function AboutPage() {
  const c = catalog.counts;
  return (
    <div className="hero-gradient min-h-screen">
      <div className="mx-auto max-w-3xl px-4 pt-8 pb-16 md:px-8">
        <h1 className="text-2xl font-extrabold md:text-3xl">About zeyadApp</h1>
        <p className="mt-3 text-sm leading-relaxed text-neutral-300">
          zeyadApp is a completely free music player: streaming, playlists, favorites, albums, offline downloads and a
          built-in URL downloader. No accounts, no subscriptions, no payments, no ads. All music comes from sources
          that publish it freely and legally.
        </p>

        <h2 className="mt-8 text-lg font-bold">Music sources & licenses</h2>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-neutral-300">
          <div className="rounded-xl border border-white/10 bg-neutral-900/60 p-4">
            <p className="font-semibold text-white">Wikimedia Commons — {c.wikimedia} tracks</p>
            <p className="mt-1 text-xs text-neutral-400">
              CC BY / CC BY-SA / CC0 / Public-domain recordings uploaded to commons.wikimedia.org. Each track page
              (⋮ menu → Track info) links to its exact license and author.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-neutral-900/60 p-4">
            <p className="font-semibold text-white">incompetech — Kevin MacLeod, {c.incompetech} tracks</p>
            <p className="mt-1 text-xs text-neutral-400">
              Licensed under Creative Commons BY 3.0. Music by Kevin MacLeod (incompetech.com).
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-neutral-900/60 p-4">
            <p className="font-semibold text-white">SoundHelix — {c.soundhelix} tracks</p>
            <p className="mt-1 text-xs text-neutral-400">
              Free algorithmically-generated demo songs by T. Schürger (soundhelix.com), offered for testing music software.
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs text-neutral-500">
          Total: {c.tracks} tracks in {c.albums} albums, verified link-by-link at build time.
        </p>

        <h2 className="mt-8 text-lg font-bold">How offline works</h2>
        <p className="mt-2 text-sm leading-relaxed text-neutral-300">
          “Save offline” stores the actual audio file inside your browser (IndexedDB + service worker cache), so the
          app and your downloaded songs open with zero internet. Nothing is uploaded anywhere — files stay on your
          device. Clearing browser data or using private/incognito windows removes stored music.
        </p>

        <h2 className="mt-8 text-lg font-bold">Keyboard shortcuts</h2>
        <ul className="mt-2 grid gap-1.5 text-sm text-neutral-300 sm:grid-cols-2">
          <li><kbd className="rounded bg-white/10 px-1.5 py-0.5 text-xs">Space</kbd> play / pause</li>
          <li><kbd className="rounded bg-white/10 px-1.5 py-0.5 text-xs">←</kbd> / <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-xs">→</kbd> seek 5 s</li>
          <li><kbd className="rounded bg-white/10 px-1.5 py-0.5 text-xs">Shift</kbd> + <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-xs">←</kbd>/<kbd className="rounded bg-white/10 px-1.5 py-0.5 text-xs">→</kbd> previous / next</li>
          <li><kbd className="rounded bg-white/10 px-1.5 py-0.5 text-xs">↑</kbd> / <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-xs">↓</kbd> volume</li>
          <li><kbd className="rounded bg-white/10 px-1.5 py-0.5 text-xs">M</kbd> mute</li>
        </ul>

        <h2 className="mt-8 text-lg font-bold">Staying legal</h2>
        <p className="mt-2 text-sm leading-relaxed text-neutral-300">
          Only fetch music you have the right to keep. The downloader is intended for freely-licensed files, your own
          uploads and direct links the author has published for distribution. Respect each track’s license —
          attribution requirements (like CC BY) apply when you share the music onward.
        </p>
      </div>
    </div>
  );
}
