import type { CatalogTrack, RawTrack } from "./types";

/**
 * Expands the compact catalog JSON into full CatalogTrack objects.
 *
 * The shipped JSON is normalized to save space: for Wikimedia tracks the
 * download URL, page URL, MIME type and genre are omitted and re-derived
 * here at load time (they are deterministic functions of the stored
 * filename + hash path). This module is dependency-free so it can also be
 * imported directly by plain Node scripts (type stripping) for verification.
 */

const WIKI_UPLOAD = "https://upload.wikimedia.org/wikipedia/commons/";
const WIKI_PAGE = "https://commons.wikimedia.org/wiki/File:";

const MIME_BY_EXT: Record<string, string> = {
  ogg: "application/ogg",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  webm: "audio/webm",
};

/** Constant source-level page URLs (per-source landing pages). */
const PAGE_BY_SOURCE: Record<string, string> = {
  incompetech: "https://incompetech.com/music/royalty-free/",
  soundhelix: "https://www.soundhelix.com/audio-examples",
};

const UTF8 = new TextEncoder();

/** Percent-encode one code point as uppercase UTF-8 octets. */
function pct(ch: string): string {
  let out = "";
  for (const b of UTF8.encode(ch)) {
    out += "%" + b.toString(16).toUpperCase().padStart(2, "0");
  }
  return out;
}

/** Encoding used in upload.wikimedia.org URLs: unreserved ASCII only. */
const encWikiUrl = (f: string) =>
  f.replace(/[^A-Za-z0-9\-_.~]/gu, pct);

/** Encoding used in commons.wikimedia.org/wiki/File: URLs (looser safe set). */
const encWikiPage = (f: string) =>
  f.replace(/[^A-Za-z0-9!(),\-.;~_]/gu, pct);

export function expandTrack(
  raw: RawTrack,
  albumGenre: string,
  albumName: string,
): CatalogTrack {
  const mime = raw.mime ?? MIME_BY_EXT[raw.ext] ?? "application/octet-stream";
  const base = {
    id: raw.id,
    title: raw.title,
    artist: raw.artist,
    albumId: raw.albumId,
    album: albumName,
    genre: raw.genre ?? albumGenre,
    mime,
    ext: raw.ext,
    size: raw.size,
    duration: raw.duration ?? null,
    license: raw.license,
    source: raw.source,
  };
  if (raw.source === "wikimedia" && raw.hp && raw.f) {
    return {
      ...base,
      url: WIKI_UPLOAD + raw.hp + "/" + encWikiUrl(raw.f),
      pageUrl: WIKI_PAGE + encWikiPage(raw.f),
    };
  }
  return {
    ...base,
    url: raw.url ?? "",
    pageUrl: raw.pageUrl ?? PAGE_BY_SOURCE[raw.source],
  };
}
