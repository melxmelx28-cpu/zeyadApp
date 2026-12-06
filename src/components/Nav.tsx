"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Disc3, Download, FileDown, Globe, Heart, Home, Library, Music2, Plus, Search } from "lucide-react";
import { useLibrary } from "@/lib/library";

const NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/search", label: "Search", icon: Search },
  { href: "/albums", label: "Albums", icon: Disc3 },
  { href: "/library", label: "Library", icon: Library },
  { href: "/downloads", label: "Offline", icon: Download },
];

export function Sidebar() {
  const pathname = usePathname();
  const lib = useLibrary();
  return (
    <aside className="fixed bottom-[84px] left-0 top-0 z-40 hidden w-60 flex-col gap-2 bg-neutral-950 p-2 md:flex">
      <Link href="/" className="flex items-center gap-2 px-3 py-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-black">
          <Music2 size={18} />
        </span>
        <span className="text-lg font-extrabold tracking-tight text-white">zeyadApp</span>
      </Link>

      <nav className="rounded-xl bg-neutral-900/80 p-1.5">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                active ? "bg-white/10 text-white" : "text-neutral-400 hover:text-white"
              }`}
            >
              <Icon size={19} />
              {label}
            </Link>
          );
        })}
        <Link
          href="/downloader"
          className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
            pathname.startsWith("/downloader") ? "bg-white/10 text-white" : "text-neutral-400 hover:text-white"
          }`}
        >
          <FileDown size={19} />
          Downloader
        </Link>
      </nav>

      <div className="flex min-h-0 flex-1 flex-col rounded-xl bg-neutral-900/80 p-1.5">
        <div className="flex items-center justify-between px-3 py-2">
          <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">Playlists</span>
          <button
            onClick={async () => {
              const p = await lib.createPlaylist("New Playlist " + (lib.playlists.length + 1));
              window.location.href = `/playlist/${p.id}`;
            }}
            className="rounded-full p-1 text-neutral-400 hover:text-white"
            aria-label="New playlist"
            title="New playlist"
          >
            <Plus size={16} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-2">
          <Link
            href="/library?tab=favorites"
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-neutral-300 hover:bg-white/5"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded bg-gradient-to-br from-indigo-500 to-purple-600">
              <Heart size={13} fill="currentColor" />
            </span>
            Favorites
          </Link>
          {lib.playlists.map((p) => (
            <Link
              key={p.id}
              href={`/playlist/${p.id}`}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-neutral-300 hover:bg-white/5"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded bg-gradient-to-br from-emerald-700 to-neutral-700">
                <Music2 size={12} />
              </span>
              <span className="truncate">{p.name}</span>
              <span className="ml-auto text-xs text-neutral-500">{p.items.length}</span>
            </Link>
          ))}
          {lib.playlists.length === 0 && (
            <p className="px-3 py-3 text-xs leading-relaxed text-neutral-500">
              Create your first playlist — tap + above or the heart on any song.
            </p>
          )}
        </div>
        <Link href="/about" className="flex items-center gap-2 px-3 py-2 text-xs text-neutral-500 hover:text-neutral-300">
          <Globe size={13} /> Sources & licenses
        </Link>
      </div>
    </aside>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-[75] flex border-t border-white/10 bg-neutral-950/95 backdrop-blur md:hidden">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium ${
              active ? "text-emerald-400" : "text-neutral-400"
            }`}
          >
            <Icon size={20} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
