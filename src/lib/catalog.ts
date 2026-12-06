import metaJson from "@/data/catalog/meta.json";
import albumsJson from "@/data/catalog/albums.json";
import tracks1 from "@/data/catalog/tracks-1.json";
import tracks2 from "@/data/catalog/tracks-2.json";
import tracks3 from "@/data/catalog/tracks-3.json";
import tracks4 from "@/data/catalog/tracks-4.json";
import tracks5 from "@/data/catalog/tracks-5.json";
import tracks6 from "@/data/catalog/tracks-6.json";
import tracks7 from "@/data/catalog/tracks-7.json";
import type { Catalog, CatalogAlbum, CatalogTrack, RawCatalog } from "./types";
import { expandTrack } from "./derive";

// The catalog is stored as split JSON parts (meta + albums + tracks-1..7) so it
// stays reviewable in git; merged here into the exact same structure as before.
const raw = {
  generatedAt: metaJson.generatedAt,
  counts: metaJson.counts,
  albums: albumsJson,
  tracks: [...tracks1, ...tracks2, ...tracks3, ...tracks4, ...tracks5, ...tracks6, ...tracks7],
} as unknown as RawCatalog;
const genreByAlbum = new Map(raw.albums.map((a) => [a.id, a.genre] as const));
const nameByAlbum = new Map(raw.albums.map((a) => [a.id, a.name] as const));

export const catalog: Catalog = {
  generatedAt: raw.generatedAt,
  counts: raw.counts,
  albums: raw.albums,
  tracks: raw.tracks.map((t) =>
    expandTrack(t, genreByAlbum.get(t.albumId) ?? "", nameByAlbum.get(t.albumId) ?? ""),
  ),
};

const trackIndex = new Map<string, CatalogTrack>();
for (const t of catalog.tracks) trackIndex.set(t.id, t);

const albumIndex = new Map<string, CatalogAlbum & { trackIds: string[] }>();
for (const a of catalog.albums) albumIndex.set(a.id, { ...a, trackIds: [] });
for (const t of catalog.tracks) {
  const a = albumIndex.get(t.albumId);
  if (a) a.trackIds.push(t.id);
}

export function getTrack(id: string): CatalogTrack | undefined {
  return trackIndex.get(id);
}

export function getAlbum(id: string): (CatalogAlbum & { trackIds: string[] }) | undefined {
  return albumIndex.get(id);
}

export function albumTracks(albumId: string): CatalogTrack[] {
  const a = albumIndex.get(albumId);
  if (!a) return [];
  return a.trackIds.map((id) => trackIndex.get(id)!).filter(Boolean);
}

export function allTracks(): CatalogTrack[] {
  return catalog.tracks;
}

export function allAlbums(): (CatalogAlbum & { trackIds: string[] })[] {
  return [...albumIndex.values()];
}

export interface SearchHit {
  tracks: CatalogTrack[];
  albums: (CatalogAlbum & { trackIds: string[] })[];
}

export function searchCatalog(query: string, limit = 60): SearchHit {
  const q = query.toLowerCase().trim();
  if (!q) return { tracks: [], albums: [] };
  const terms = q.split(/\s+/);
  const matches = (text: string) => terms.every((t) => text.toLowerCase().includes(t));

  const tracks: CatalogTrack[] = [];
  for (const t of catalog.tracks) {
    if (
      matches(`${t.title} ${t.artist} ${t.album} ${t.genre}`)
    ) {
      tracks.push(t);
      if (tracks.length >= limit) break;
    }
  }
  const albums = allAlbums().filter((a) => matches(`${a.name} ${a.artist} ${a.genre}`)).slice(0, 24);
  return { tracks, albums };
}

export const SOURCE_LABEL: Record<string, string> = {
  wikimedia: "Wikimedia Commons",
  incompetech: "incompetech (Kevin MacLeod)",
  soundhelix: "SoundHelix",
  offline: "Offline download",
  device: "Imported file",
};
