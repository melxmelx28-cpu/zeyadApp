"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import * as db from "@/lib/db";
import { getTrack } from "@/lib/catalog";
import type { AnyTrack, CatalogTrack, DownloadedTrack, FavoriteEntry, Playlist } from "./types";
import { parseFilename, uid } from "./utils";
import { useToast } from "@/components/Toast";

interface LibraryCtx {
  ready: boolean;
  downloads: DownloadedTrack[];
  playlists: Playlist[];
  favoriteIds: Set<string>;
  favorites: AnyTrack[];
  storageUsed: number;
  /** Resolve any track id to a playable item (catalog first, then snapshot, then download). */
  resolve: (id: string, snapshot?: CatalogTrack | null) => AnyTrack | null;
  isFavorite: (id: string) => boolean;
  toggleFavorite: (t: AnyTrack) => void;
  createPlaylist: (name: string, description?: string) => Promise<Playlist>;
  deletePlaylist: (id: string) => Promise<void>;
  renamePlaylist: (id: string, name: string) => Promise<void>;
  addToPlaylist: (playlistId: string, t: AnyTrack) => Promise<void>;
  removeFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  /** Download a remote track / URL into the offline library (with progress). */
  downloadTrack: (t: AnyTrack, opts?: { silent?: boolean }) => Promise<boolean>;
  /** Store a raw blob + metadata (used by the URL downloader). */
  addRaw: (meta: DownloadedTrack, blob: Blob) => Promise<void>;
  deleteDownloaded: (id: string) => Promise<void>;
  renameDownloaded: (id: string, title: string, artist: string) => Promise<void>;
  importFiles: (files: FileList | File[]) => Promise<void>;
  /** Object URL for a downloaded track's blob (cached). */
  blobUrl: (id: string) => Promise<string | null>;
  saveToDevice: (t: DownloadedTrack) => Promise<void>;
  downloadState: Record<string, { status: "downloading" | "error" | "done"; progress: number; error?: string }>;
}

const Ctx = createContext<LibraryCtx | null>(null);

export function useLibrary(): LibraryCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useLibrary outside provider");
  return ctx;
}

const MAX_PROXY_BYTES = 300 * 1024 * 1024;

export function LibraryProvider({ children }: { children: ReactNode }) {
  const { push } = useToast();
  const [ready, setReady] = useState(false);
  const [downloads, setDownloads] = useState<DownloadedTrack[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [favEntries, setFavEntries] = useState<FavoriteEntry[]>([]);
  const [storageUsed, setStorageUsed] = useState(0);
  const [downloadState, setDownloadState] = useState<LibraryCtx["downloadState"]>({});
  const blobUrls = useRef(new Map<string, string>());

  // initial load
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        let [dls, pls, favs] = await Promise.all([db.allDownloads(), db.allPlaylists(), db.allFavorites()]);
        if (!alive) return;
        // self-heal: drop metadata whose audio blob is missing (browser eviction / partial writes)
        const broken: string[] = [];
        for (const d of dls) {
          const blob = await db.getBlob(d.id);
          if (!blob || blob.size === 0) broken.push(d.id);
        }
        if (broken.length) {
          for (const id of broken) await db.deleteDownload(id);
          dls = dls.filter((d) => !broken.includes(d.id));
        }
        setDownloads(dls);
        setPlaylists(pls);
        setFavEntries(favs);
        navigator.storage?.estimate?.().then((e) => setStorageUsed(e.usage || 0));
      } catch (e) {
        console.error("library load failed", e);
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const refreshStorage = useCallback(() => {
    navigator.storage?.estimate?.().then((e) => setStorageUsed(e.usage || 0));
  }, []);

  const resolve = useCallback(
    (id: string, snapshot?: CatalogTrack | null): AnyTrack | null => {
      if (id.startsWith("d-")) return downloads.find((d) => d.id === id) ?? null;
      return getTrack(id) ?? snapshot ?? null;
    },
    [downloads]
  );

  const favorites = useMemo<AnyTrack[]>(() => {
    return favEntries
      .map((f) => {
        if (f.id.startsWith("d-")) return downloads.find((d) => d.id === f.id) ?? null;
        return getTrack(f.id) ?? f.snapshot ?? null;
      })
      .filter(Boolean) as AnyTrack[];
  }, [favEntries, downloads]);

  const isFavorite = useCallback(
    (id: string) => favEntries.some((f) => f.id === id),
    [favEntries]
  );

  const toggleFavorite = useCallback(
    (t: AnyTrack) => {
      const exists = favEntries.some((f) => f.id === t.id);
      if (exists) {
        setFavEntries((f) => f.filter((x) => x.id !== t.id));
        db.removeFavorite(t.id);
        push("Removed from Favorites", "info");
      } else {
        const entry: FavoriteEntry = {
          id: t.id,
          addedAt: Date.now(),
          snapshot: getTrack(t.id) ? null : (t as CatalogTrack),
        };
        setFavEntries((f) => [entry, ...f]);
        db.saveFavorite(entry);
        push("Added to Favorites ♥");
      }
    },
    [favEntries, push]
  );

  const createPlaylist = useCallback(
    async (name: string, description?: string) => {
      const p: Playlist = {
        id: uid(),
        name: name.trim() || "New Playlist",
        description,
        createdAt: Date.now(),
        items: [],
      };
      await db.savePlaylist(p);
      setPlaylists((ps) => [p, ...ps]);
      return p;
    },
    []
  );

  const deletePlaylist = useCallback(
    async (id: string) => {
      await db.deletePlaylist(id);
      setPlaylists((ps) => ps.filter((p) => p.id !== id));
      push("Playlist deleted", "info");
    },
    [push]
  );

  const renamePlaylist = useCallback(async (id: string, name: string) => {
    const next = playlists.find((p) => p.id === id);
    if (!next) return;
    const updated = { ...next, name };
    await db.savePlaylist(updated);
    setPlaylists((ps) => ps.map((p) => (p.id === id ? updated : p)));
  }, [playlists]);

  const addToPlaylist = useCallback(
    async (playlistId: string, t: AnyTrack) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl) return;
      if (pl.items.some((i) => i.id === t.id)) {
        push(`Already in "${pl.name}"`, "info");
        return;
      }
      const updated: Playlist = {
        ...pl,
        items: [
          ...pl.items,
          { id: t.id, addedAt: Date.now(), snapshot: getTrack(t.id) ? null : (t as CatalogTrack) },
        ],
      };
      await db.savePlaylist(updated);
      setPlaylists((ps) => ps.map((p) => (p.id === playlistId ? updated : p)));
      push(`Added to "${pl.name}"`);
    },
    [playlists, push]
  );

  const removeFromPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl) return;
      const updated = { ...pl, items: pl.items.filter((i) => i.id !== trackId) };
      await db.savePlaylist(updated);
      setPlaylists((ps) => ps.map((p) => (p.id === playlistId ? updated : p)));
    },
    [playlists]
  );

  // ---------- downloads ----------
  const setProg = useCallback((id: string, patch: Partial<LibraryCtx["downloadState"][string]>) => {
    setDownloadState((s) => {
      const prev = s[id] ?? { status: "downloading" as const, progress: 0 };
      const next = { ...prev, ...patch, status: patch.status ?? prev.status, progress: patch.progress ?? prev.progress };
      return { ...s, [id]: next };
    });
  }, []);

  const blobUrl = useCallback(async (id: string): Promise<string | null> => {
    const cached = blobUrls.current.get(id);
    if (cached) return cached;
    const blob = await db.getBlob(id);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    blobUrls.current.set(id, url);
    return url;
  }, []);

  const persistDownload = useCallback(
    async (meta: DownloadedTrack, blob: Blob, silent?: boolean) => {
      try {
        await db.saveDownload(meta, blob);
      } catch (e) {
        console.error("[persistDownload] save failed", meta.id, e);
        throw e;
      }
      const url = URL.createObjectURL(blob);
      blobUrls.current.set(meta.id, url);
      setDownloads((d) => [meta, ...d.filter((x) => x.id !== meta.id)]);
      refreshStorage();
      if (!silent) push(`Saved offline: ${meta.title}`);
    },
    [push, refreshStorage]
  );

  const downloadTrack = useCallback(
    async (t: AnyTrack, opts?: { silent?: boolean }): Promise<boolean> => {
      const url = (t as CatalogTrack).url || "";
      if (!url) return false;
      const id = t.id;
      if (downloads.some((d) => d.sourceUrl === url)) {
        push("Already in your offline library", "info");
        return true;
      }
      try {
        setProg(id, { status: "downloading", progress: 0 });
        // Try server proxy first (works around CORS), fall back to direct fetch.
        let res: Response | null = null;
        let viaProxy = true;
        try {
          res = await fetch("/api/download", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url }),
          });
          if (!res.ok) {
            const info = await res.json().catch(() => ({}));
            throw new Error(info?.error || `proxy HTTP ${res.status}`);
          }
        } catch (proxyErr) {
          viaProxy = false;
          res = null;
          try {
            res = await fetch(url, { mode: "cors", signal: AbortSignal.timeout(180000) });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
          } catch (directErr) {
            throw new Error(
              proxyErr instanceof Error && proxyErr.message.startsWith("proxy") === false
                ? proxyErr.message
                : directErr instanceof Error
                  ? directErr.message
                  : "download failed"
            );
          }
        }
        if (!res) throw new Error("download failed");

        const mime = res.headers.get("x-zyl-content-type") || res.headers.get("content-type") || "audio/mpeg";
        if (/^text\/html/i.test(mime)) {
          throw new Error("That URL is a web page, not an audio file");
        }
        const totalHeader =
          res.headers.get("x-zyl-length") || res.headers.get("content-length") || "0";
        const total = parseInt(totalHeader, 10) || 0;

        const reader = res.body?.getReader();
        if (!reader) throw new Error("no stream");
        const chunks: Uint8Array[] = [];
        let received = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            if (received > MAX_PROXY_BYTES) {
              await reader.cancel();
              throw new Error("File exceeds 300 MB limit");
            }
            if (total) {
              setProg(id, { progress: Math.min(99, Math.round((received / total) * 100)) });
            }
          }
        }
        const blob = new Blob(chunks as BlobPart[], { type: mime });
        const ext =
          (res.headers.get("x-zyl-ext") || "").replace(/[^a-z0-9]/gi, "") ||
          (url.split("?")[0].match(/\.([a-z0-9]{1,5})$/i)?.[1] ?? "mp3").toLowerCase();
        const filename = decodeURIComponent(url.split("?")[0].split("/").pop() || "track");
        const parsed = parseFilename(filename);
        // probe duration
        let duration: number | null = null;
        try {
          const probeUrl = URL.createObjectURL(blob);
          duration = await new Promise<number | null>((resolveP) => {
            const a = new Audio();
            a.preload = "metadata";
            const doneP = (v: number | null) => {
              a.src = "";
              URL.revokeObjectURL(probeUrl);
              resolveP(v);
            };
            a.onloadedmetadata = () => {
              if (a.duration === Infinity) {
                a.currentTime = 1e7;
                a.ontimeupdate = () => {
                  a.ontimeupdate = null;
                  doneP(a.duration);
                };
              } else doneP(a.duration);
            };
            a.onerror = () => doneP(null);
            a.src = probeUrl;
            setTimeout(() => doneP(a.duration && isFinite(a.duration) ? a.duration : null), 8000);
          });
        } catch {}

        const meta: DownloadedTrack = {
          id: `d-${uid()}`,
          title: parsed.title || t.title,
          artist: parsed.artist || t.artist || "Unknown artist",
          album: t.album || "Offline",
          genre: t.genre || "Music",
          sourceUrl: url,
          mime: mime.split(";")[0],
          ext,
          size: blob.size,
          duration,
          license: t.license || "",
          source: t.source || "offline",
          pageUrl: t.pageUrl,
          addedAt: Date.now(),
        };
        await persistDownload(meta, blob, opts?.silent);
        setProg(id, { status: "done", progress: 100 });
        setDownloadState((s) => {
          const { [id]: _drop, ...rest } = s;
          return rest;
        });
        return true;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "download failed";
        console.error("[downloadTrack]", id, msg, e instanceof Error ? e.stack?.slice(0, 300) : e);
        setProg(id, { status: "error", error: msg });
        if (!opts?.silent) push(`Download failed: ${msg}`, "error");
        setTimeout(() => {
          setDownloadState((s) => {
            const { [id]: _drop, ...rest } = s;
            return rest;
          });
        }, 6000);
        return false;
      }
    },
    [downloads, persistDownload, push, setProg]
  );

  const deleteDownloaded = useCallback(
    async (id: string) => {
      const url = blobUrls.current.get(id);
      if (url) {
        URL.revokeObjectURL(url);
        blobUrls.current.delete(id);
      }
      await db.deleteDownload(id);
      setDownloads((d) => d.filter((x) => x.id !== id));
      refreshStorage();
      push("Removed from offline library", "info");
    },
    [push, refreshStorage]
  );

  const renameDownloaded = useCallback(
    async (id: string, title: string, artist: string) => {
      const meta = downloads.find((d) => d.id === id);
      if (!meta) return;
      const updated = { ...meta, title, artist };
      await db.updateDownload(updated);
      setDownloads((d) => d.map((x) => (x.id === id ? updated : x)));
    },
    [downloads]
  );

  const importFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = [...files].filter(
        (f) => /^audio\//.test(f.type) || /\.(mp3|ogg|oga|opus|flac|wav|m4a|aac|webm)$/i.test(f.name)
      );
      if (!list.length) {
        push("No audio files found", "error");
        return;
      }
      for (const f of list) {
        const parsed = parseFilename(f.name);
        let duration: number | null = null;
        try {
          const probeUrl = URL.createObjectURL(f);
          duration = await new Promise<number | null>((resolveP) => {
            const a = new Audio();
            a.preload = "metadata";
            a.onloadedmetadata = () => resolveP(isFinite(a.duration) ? a.duration : null);
            a.onerror = () => resolveP(null);
            a.src = probeUrl;
            setTimeout(() => resolveP(null), 8000);
          });
          URL.revokeObjectURL(probeUrl);
        } catch {}
        const ext = f.name.split(".").pop()?.toLowerCase() || "mp3";
        const meta: DownloadedTrack = {
          id: `d-${uid()}`,
          title: parsed.title || f.name,
          artist: parsed.artist || "Imported",
          album: "Device imports",
          genre: "Music",
          sourceUrl: "",
          mime: f.type || "audio/mpeg",
          ext,
          size: f.size,
          duration,
          license: "Your file",
          source: "device",
          addedAt: Date.now(),
        };
        await persistDownload(meta, f);
      }
      push(`Imported ${list.length} file${list.length > 1 ? "s" : ""} to offline library`);
    },
    [persistDownload, push]
  );

  const saveToDevice = useCallback(
    async (t: DownloadedTrack) => {
      const blob = await db.getBlob(t.id);
      if (!blob) {
        push("File not found", "error");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${t.artist ? t.artist + " - " : ""}${t.title}.${t.ext}`.replace(/[\\/:*?"<>|]/g, "_");
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      push(`Saved ${a.download} to your device`);
    },
    [push]
  );

  const value: LibraryCtx = {
    ready,
    downloads,
    playlists,
    favoriteIds: new Set(favEntries.map((f) => f.id)),
    favorites,
    storageUsed,
    resolve,
    isFavorite,
    toggleFavorite,
    createPlaylist,
    deletePlaylist,
    renamePlaylist,
    addToPlaylist,
    removeFromPlaylist,
    downloadTrack,
    addRaw: persistDownload,
    deleteDownloaded,
    renameDownloaded,
    importFiles,
    blobUrl,
    saveToDevice,
    downloadState,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
