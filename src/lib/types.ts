/** Track as stored in the compact catalog JSON (derived fields omitted). */
export interface RawTrack {
  id: string;
  title: string;
  artist: string;
  albumId: string;
  genre?: string; // omitted when identical to the album's genre
  url?: string; // stored for non-wikimedia sources
  mime?: string; // stored only where ext->mime is ambiguous (flac)
  ext: string;
  size: number;
  duration: number | null;
  license: string;
  source: string; // wikimedia | incompetech | soundhelix
  pageUrl?: string;
  hp?: string; // wikimedia hash path "x/xx"
  f?: string; // wikimedia filename
}

export interface RawCatalog {
  generatedAt: string;
  counts: { tracks: number; albums: number; wikimedia: number; incompetech: number; soundhelix: number };
  albums: CatalogAlbum[];
  tracks: RawTrack[];
}

export interface CatalogTrack {
  id: string;
  title: string;
  artist: string;
  albumId: string;
  album: string;
  genre: string;
  url: string;
  mime: string;
  ext: string;
  size: number;
  duration: number | null;
  license: string;
  source: string; // wikimedia | incompetech | soundhelix
  pageUrl?: string;
}

export interface CatalogAlbum {
  id: string;
  name: string;
  artist: string;
  genre: string;
}

export interface Catalog {
  generatedAt: string;
  counts: { tracks: number; albums: number; wikimedia: number; incompetech: number; soundhelix: number };
  albums: CatalogAlbum[];
  tracks: CatalogTrack[];
}

export interface DownloadedTrack {
  id: string; // d-<uuid>
  title: string;
  artist: string;
  album: string;
  genre: string;
  sourceUrl: string;
  mime: string;
  ext: string;
  size: number;
  duration: number | null;
  license: string;
  source: string; // offline | wikimedia | incompetech | soundhelix | device
  pageUrl?: string;
  addedAt: number;
}

export interface PlaylistItem {
  id: string; // track id (catalog / discovered / downloaded)
  addedAt: number;
  snapshot?: CatalogTrack | null; // stored for tracks not in static catalog (e.g. discovered online)
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  items: PlaylistItem[];
}

export interface FavoriteEntry {
  id: string;
  addedAt: number;
  snapshot?: CatalogTrack | null;
}

/** Any playable item: catalog track, discovered track or downloaded track. */
export type AnyTrack = CatalogTrack | DownloadedTrack;

export function isDownloaded(t: AnyTrack): t is DownloadedTrack {
  return (t as DownloadedTrack).addedAt !== undefined;
}

export function trackSubtitle(t: AnyTrack): string {
  return t.artist || (isDownloaded(t) ? "Offline track" : "Unknown artist");
}
