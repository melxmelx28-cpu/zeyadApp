"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  Clock3,
  Download,
  Heart,
  Info,
  ListEnd,
  ListPlus,
  ListStart,
  Pencil,
  Play,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { usePlayer } from "@/lib/player";
import { useLibrary } from "@/lib/library";
import { isDownloaded, type AnyTrack } from "@/lib/types";
import { fmtTime } from "@/lib/utils";
import { CoverArt } from "./CoverArt";
import { Modal } from "./Modal";
import { SOURCE_LABEL } from "@/lib/catalog";
import { useToast } from "./Toast";

export function TrackRow({
  track,
  index,
  onPlay,
  showAlbum = false,
  playlistId,
  queueIdx,
}: {
  track: AnyTrack;
  index?: number;
  onPlay: () => void;
  showAlbum?: boolean;
  playlistId?: string;
  queueIdx?: number;
}) {
  const player = usePlayer();
  const lib = useLibrary();
  const { push } = useToast();
  const [menu, setMenu] = useState<null | "main" | "playlists">(null);
  const [menuPos, setMenuPos] = useState({ x: 0, y: 0 });
  const [infoOpen, setInfoOpen] = useState(false);
  const [newPlName, setNewPlName] = useState("");
  const btnRef = useRef<HTMLButtonElement>(null);

  const current = player.isCurrent(track);
  const fav = lib.isFavorite(track.id);
  const dlState = lib.downloadState[track.id];
  const dur = current && player.duration > 0 ? player.duration : (track.duration ?? null);

  const openMenu = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (r) setMenuPos({ x: r.left, y: r.bottom });
    setMenu("main");
  };

  const menuW = 260;
  const menuX = Math.max(8, Math.min(menuPos.x, (typeof window !== "undefined" ? window.innerWidth : 400) - menuW - 8));
  const menuH = 420;
  const menuY = Math.min(menuPos.y, (typeof window !== "undefined" ? window.innerHeight : 800) - menuH - 8);

  return (
    <div
      className={`group grid grid-cols-[2rem_2.75rem_1fr_auto] items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-white/[0.07] md:grid-cols-[2rem_2.75rem_minmax(0,2.2fr)_minmax(0,1.4fr)_auto] ${
        current ? "bg-white/[0.05]" : ""
      }`}
    >
      <button
        onClick={(e) => {
          e.stopPropagation();
          if (current) player.toggle();
          else onPlay();
        }}
        className="flex h-8 w-8 items-center justify-center text-sm text-neutral-400"
        aria-label={current ? "Pause" : "Play"}
      >
        {current && player.playing ? (
          <>
            <span className="eq group-hover:hidden">
              <i /><i /><i />
            </span>
            <PauseIcon />
          </>
        ) : (
          <>
            <span className={`group-hover:hidden ${current ? "text-emerald-400" : ""}`}>
              {index !== undefined ? String(index + 1).padStart(2, "0") : <Play size={15} />}
            </span>
            <span className="hidden group-hover:block">
              {current && player.playing ? <PauseIcon /> : <Play size={15} className="text-white" />}
            </span>
          </>
        )}
      </button>

      <button onClick={onPlay} className="shrink-0" aria-label={`Play ${track.title}`}>
        <CoverArt id={track.id} label={track.album || track.title} className="h-11 w-11" />
      </button>

      <button onClick={onPlay} className="min-w-0 text-left">
        <div className={`truncate text-sm font-medium ${current ? "text-emerald-400" : "text-white"}`}>
          {track.title}
        </div>
        <div className="truncate text-xs text-neutral-400">{track.artist || "Unknown artist"}</div>
      </button>

      {showAlbum && (
        <div className="hidden min-w-0 truncate text-sm text-neutral-400 md:block">{track.album}</div>
      )}

      <div className="flex items-center gap-1 md:gap-2">
        {dlState?.status === "downloading" && (
          <span className="hidden text-[11px] text-emerald-400 md:inline">{dlState.progress}%</span>
        )}
        <button
          onClick={() => lib.toggleFavorite(track)}
          className={`rounded-full p-1.5 transition-colors ${
            fav ? "text-emerald-400" : "text-neutral-400 opacity-0 hover:text-white group-hover:opacity-100 md:opacity-0 max-md:opacity-100"
          }`}
          aria-label="Toggle favorite"
        >
          <Heart size={16} fill={fav ? "currentColor" : "none"} />
        </button>
        <span className="w-11 text-right text-xs tabular-nums text-neutral-400">{fmtTime(dur)}</span>
        <button
          ref={btnRef}
          onClick={(e) => {
            e.stopPropagation();
            if (menu) setMenu(null);
            else openMenu();
          }}
          className="rounded-full p-1.5 text-neutral-400 hover:text-white"
          aria-label="More options"
        >
          <MoreIcon />
        </button>
      </div>

      {menu && (
        <>
          <div className="fixed inset-0 z-[90]" onClick={() => setMenu(null)} />
          <div
            className="fixed z-[95] w-[260px] overflow-hidden rounded-xl border border-white/10 bg-neutral-900 py-1.5 shadow-2xl"
            style={{ left: menuX, top: Math.max(8, menuY) }}
            onClick={(e) => e.stopPropagation()}
          >
            {menu === "main" ? (
              <MenuItemList>
                <Item icon={<ListStart size={15} />} label="Play next" onClick={() => { player.playNext(track); setMenu(null); push("Playing next"); }} />
                <Item icon={<ListEnd size={15} />} label="Add to queue" onClick={() => { player.addToQueue(track); setMenu(null); push("Added to queue"); }} />
                <Item icon={<ListPlus size={15} />} label="Add to playlist…" onClick={() => setMenu("playlists")} />
                {!isDownloaded(track) && !lib.downloads.some((d) => d.sourceUrl === (track as { url?: string }).url) && (
                  <Item
                    icon={<Download size={15} />}
                    label={dlState?.status === "downloading" ? `Downloading… ${dlState.progress}%` : "Save offline"}
                    onClick={async () => {
                      setMenu(null);
                      await lib.downloadTrack(track);
                    }}
                  />
                )}
                {isDownloaded(track) && (
                  <>
                    <Item icon={<Save size={15} />} label="Export file to device" onClick={async () => { setMenu(null); await lib.saveToDevice(track); }} />
                    <Item icon={<Pencil size={15} />} label="Rename" onClick={() => { setMenu(null); const t = window.prompt("New title", track.title); if (t) lib.renameDownloaded(track.id, t, track.artist); }} />
                    <Item icon={<Trash2 size={15} />} label="Delete from library" danger onClick={async () => { setMenu(null); await lib.deleteDownloaded(track.id); }} />
                  </>
                )}
                <Item icon={<Info size={15} />} label="Track info" onClick={() => { setMenu(null); setInfoOpen(true); }} />
                {playlistId && (
                  <Item icon={<X size={15} />} label="Remove from playlist" danger onClick={async () => { setMenu(null); await lib.removeFromPlaylist(playlistId, track.id); }} />
                )}
                {queueIdx != null && queueIdx !== player.qi && (
                  <Item icon={<X size={15} />} label="Remove from queue" danger onClick={() => { player.removeFromQueue(queueIdx); setMenu(null); }} />
                )}
              </MenuItemList>
            ) : (
              <MenuItemList>
                <div className="px-3 pb-1 pt-1 text-xs font-semibold text-neutral-400">ADD TO PLAYLIST</div>
                <div className="max-h-56 overflow-y-auto">
                  {lib.playlists.length === 0 && (
                    <div className="px-3 py-2 text-xs text-neutral-500">No playlists yet — create one below.</div>
                  )}
                  {lib.playlists.map((p) => (
                    <Item
                      key={p.id}
                      icon={<ListPlus size={15} />}
                      label={p.name}
                      onClick={async () => {
                        setMenu(null);
                        await lib.addToPlaylist(p.id, track);
                      }}
                    />
                  ))}
                </div>
                <div className="px-3 py-2">
                  <input
                    value={newPlName}
                    onChange={(e) => setNewPlName(e.target.value)}
                    onKeyDown={async (e) => {
                      if (e.key === "Enter" && newPlName.trim()) {
                        const pl = await lib.createPlaylist(newPlName);
                        setMenu(null);
                        setNewPlName("");
                        await lib.addToPlaylist(pl.id, track);
                      }
                    }}
                    placeholder="New playlist name…"
                    className="w-full rounded-md border border-white/15 bg-black/40 px-2.5 py-1.5 text-xs outline-none focus:border-emerald-400"
                  />
                </div>
              </MenuItemList>
            )}
          </div>
        </>
      )}

      <Modal open={infoOpen} onClose={() => setInfoOpen(false)} title={track.title}>
        <dl className="space-y-2 text-sm">
          <Row k="Artist" v={track.artist || "Unknown artist"} />
          <Row k="Album" v={track.album} />
          <Row k="Source" v={SOURCE_LABEL[track.source] || track.source} />
          <Row k="License" v={track.license || "—"} />
          {isDownloaded(track) && <Row k="File" v={`${track.mime} · ${(track.size / 1024 / 1024).toFixed(1)} MB · .${track.ext}`} />}
          {!isDownloaded(track) && <Row k="Format" v={`${track.mime} · .${track.ext}`} />}
          {track.pageUrl && (
            <div className="pt-1">
              <a href={track.pageUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-emerald-400 hover:underline">
                View source page <ArrowDownToLine size={13} className="rotate-180" />
              </a>
            </div>
          )}
        </dl>
      </Modal>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex gap-3">
      <dt className="w-20 shrink-0 text-neutral-400">{k}</dt>
      <dd className="min-w-0 break-words text-white">{v}</dd>
    </div>
  );
}

function MenuItemList({ children }: { children: React.ReactNode }) {
  return <div className="py-0.5">{children}</div>;
}

function Item({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] hover:bg-white/10 ${
        danger ? "text-red-300" : "text-neutral-200"
      }`}
    >
      <span className="text-neutral-400">{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  );
}

const MoreIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <circle cx="5" cy="12" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="19" cy="12" r="1.8" />
  </svg>
);

const PauseIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <rect x="6" y="4" width="4" height="16" rx="1" />
    <rect x="14" y="4" width="4" height="16" rx="1" />
  </svg>
);

export function EquilizerBars() {
  return (
    <span className="eq">
      <i /><i /><i />
    </span>
  );
}

export const ClockIcon = Clock3;
