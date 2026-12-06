"use client";
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { DownloadedTrack, FavoriteEntry, Playlist } from "./types";

interface ZDB extends DBSchema {
  meta: { key: string; value: DownloadedTrack };
  blobs: { key: string; value: { id: string; blob: Blob } };
  playlists: { key: string; value: Playlist };
  favorites: { key: string; value: FavoriteEntry };
  settings: { key: string; value: { key: string; value: unknown } };
}

let dbPromise: Promise<IDBPDatabase<ZDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<ZDB>> {
  if (!dbPromise) {
    dbPromise = openDB("zeyadapp", 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta");
        if (!db.objectStoreNames.contains("blobs")) db.createObjectStore("blobs");
        if (!db.objectStoreNames.contains("playlists")) db.createObjectStore("playlists");
        if (!db.objectStoreNames.contains("favorites")) db.createObjectStore("favorites");
        if (!db.objectStoreNames.contains("settings")) db.createObjectStore("settings");
      },
    });
  }
  return dbPromise;
}

// ---------- downloads ----------
export async function allDownloads(): Promise<DownloadedTrack[]> {
  const db = await getDB();
  const rows = await db.getAll("meta");
  return rows.sort((a, b) => b.addedAt - a.addedAt);
}

export async function getBlob(id: string): Promise<Blob | undefined> {
  const db = await getDB();
  return (await db.get("blobs", id))?.blob;
}

export async function saveDownload(meta: DownloadedTrack, blob: Blob): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["meta", "blobs"], "readwrite");
  await Promise.all([
    tx.objectStore("meta").put(meta, meta.id),
    tx.objectStore("blobs").put({ id: meta.id, blob }, meta.id),
    tx.done,
  ]);
}

export async function updateDownload(meta: DownloadedTrack): Promise<void> {
  const db = await getDB();
  await db.put("meta", meta, meta.id);
}

export async function deleteDownload(id: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["meta", "blobs"], "readwrite");
  await Promise.all([
    tx.objectStore("meta").delete(id),
    tx.objectStore("blobs").delete(id),
    tx.done,
  ]);
}

// ---------- playlists ----------
export async function allPlaylists(): Promise<Playlist[]> {
  const db = await getDB();
  return (await db.getAll("playlists")).sort((a, b) => b.createdAt - a.createdAt);
}

export async function savePlaylist(p: Playlist): Promise<void> {
  const db = await getDB();
  await db.put("playlists", p, p.id);
}

export async function deletePlaylist(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("playlists", id);
}

// ---------- favorites ----------
export async function allFavorites(): Promise<FavoriteEntry[]> {
  const db = await getDB();
  return (await db.getAll("favorites")).sort((a, b) => b.addedAt - a.addedAt);
}

export async function saveFavorite(entry: FavoriteEntry): Promise<void> {
  const db = await getDB();
  await db.put("favorites", entry, entry.id);
}

export async function removeFavorite(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("favorites", id);
}

// ---------- settings ----------
export async function setSetting(key: string, value: unknown): Promise<void> {
  const db = await getDB();
  await db.put("settings", { key, value }, key);
}

export async function getSetting<T>(key: string): Promise<T | undefined> {
  const db = await getDB();
  return (await db.get("settings", key))?.value as T | undefined;
}
