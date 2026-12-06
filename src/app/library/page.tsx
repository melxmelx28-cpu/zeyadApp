"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart, Library as LibIcon, Music2, Plus } from "lucide-react";
import { useLibrary } from "@/lib/library";
import { CoverArt } from "@/components/CoverArt";
import { TrackList } from "@/components/TrackList";
import { usePlayer } from "@/lib/player";

export default function LibraryPage() {
  const lib = useLibrary();
  const player = usePlayer();
  const [tab, setTab] = useState<"playlists" | "favorites">("playlists");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "favorites") setTab("favorites");
  }, []);

  const favs = lib.favorites;

  return (
    <div className="hero-gradient min-h-screen">
      <div className="mx-auto max-w-6xl px-4 pt-6 md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold md:text-3xl">Your library</h1>
          <div className="flex gap-2">
            {(["playlists", "favorites"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition-colors ${
                  tab === t ? "bg-white text-black" : "bg-white/[0.08] text-neutral-300 hover:bg-white/[0.15]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {tab === "playlists" && (
          <section className="mt-6">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {/* new playlist card */}
              {creating ? (
                <div className="rounded-lg border border-emerald-400/40 bg-neutral-900 p-3">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!name.trim()) return;
                      const pl = await lib.createPlaylist(name);
                      setName("");
                      setCreating(false);
                      window.location.href = `/playlist/${pl.id}`;
                    }}
                  >
                    <input
                      autoFocus
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Playlist name"
                      className="w-full rounded-md border border-white/15 bg-black/40 px-2.5 py-2 text-sm outline-none focus:border-emerald-400"
                    />
                    <div className="mt-2 flex gap-2">
                      <button type="submit" className="rounded-full bg-emerald-500 px-3 py-1 text-xs font-bold text-black">
                        Create
                      </button>
                      <button
                        type="button"
                        onClick={() => setCreating(false)}
                        className="rounded-full border border-white/20 px-3 py-1 text-xs text-neutral-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              ) : (
                <button
                  onClick={() => setCreating(true)}
                  className="flex aspect-square flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 bg-neutral-900/50 text-neutral-400 transition-colors hover:border-emerald-400/60 hover:text-emerald-400"
                >
                  <Plus size={28} />
                  <span className="text-sm font-semibold">New playlist</span>
                </button>
              )}

              {lib.playlists.map((p) => (
                <Link
                  key={p.id}
                  href={`/playlist/${p.id}`}
                  className="group rounded-lg bg-neutral-900/60 p-3 transition-colors hover:bg-neutral-800"
                >
                  <CoverArt
                    id={p.id}
                    label={p.name}
                    className="aspect-square w-full"
                    showInitials={p.items.length === 0}
                  />
                  <div className="mt-2 truncate text-sm font-medium">{p.name}</div>
                  <div className="truncate text-xs text-neutral-400">
                    {p.items.length} song{p.items.length === 1 ? "" : "s"}
                  </div>
                </Link>
              ))}
            </div>

            {lib.playlists.length === 0 && !creating && (
              <p className="mt-6 text-sm text-neutral-400">
                No playlists yet. Create one, then use the ⋮ menu on any song → “Add to playlist”.
              </p>
            )}
          </section>
        )}

        {tab === "favorites" && (
          <section className="mt-6">
            <div className="mb-4 flex items-center gap-4">
              <span className="flex h-20 w-20 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg">
                <Heart size={34} fill="currentColor" />
              </span>
              <div>
                <h2 className="text-xl font-bold">Favorites</h2>
                <p className="text-sm text-neutral-400">{favs.length} song{favs.length === 1 ? "" : "s"}</p>
                {favs.length > 0 && (
                  <button
                    onClick={() => player.playTracks(favs, 0, "Favorites")}
                    className="mt-2 rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-bold text-black"
                  >
                    Play all
                  </button>
                )}
              </div>
            </div>
            {favs.length > 0 ? (
              <TrackList tracks={favs} label="Favorites" />
            ) : (
              <p className="text-sm text-neutral-400">
                Tap the ♡ on any song to add it here.
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
