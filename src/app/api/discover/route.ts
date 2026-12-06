import { NextRequest } from "next/server";
import { stripTags } from "@/lib/wikimedia";
import { curlText } from "@/lib/upstream";

// Vercel serverless limit; ignored when self-hosted.
export const maxDuration = 60;

const UA = "zeyadApp/1.0 (free music app live search)";

const MIME_EXT: Record<string, string> = {
  "audio/ogg": "ogg",
  "application/ogg": "ogg",
  "audio/x-flac": "flac",
  "audio/flac": "flac",
  "audio/mpeg": "mp3",
  "audio/opus": "opus",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/webm": "webm",
};

const BLACKLIST =
  /pronunciation|IPA\b|spoken|audiobook|read by|the word|recording of|language sample|recitation of/i;

async function commonsSearch(params: URLSearchParams): Promise<unknown> {
  const url = `https://commons.wikimedia.org/w/api.php?${params}`;
  // Node fetch first (portable); curl fallback (Wikimedia blocks undici, sandbox DNS quirks)
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok) return await res.json();
  } catch {}
  const text = await curlText(url, UA, 25);
  return JSON.parse(text);
}

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  if (!q) return Response.json({ tracks: [] });

  const params = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    generator: "search",
    gsrsearch: `${q} filetype:audio`,
    gsrlimit: "30",
    gsrnamespace: "6",
    prop: "imageinfo",
    iiprop: "url|size|mime|extmetadata",
    iiextmetadatafilter: "ObjectName|Artist|LicenseShortName",
    maxlag: "5",
  });

  try {
    const data = (await commonsSearch(params)) as {
      query?: { pages?: Array<{ pageid: number; title: string; imageinfo?: Array<Record<string, unknown>> }> };
    };
    const pages = data?.query?.pages || [];
    const tracks = [];
    for (const page of pages) {
      const info = page.imageinfo?.[0] as
        | { mime?: string; duration?: number; size?: number; url?: string; descriptionurl?: string; extmetadata?: Record<string, { value?: string }> }
        | undefined;
      if (!info) continue;
      const ext = MIME_EXT[info.mime || ""];
      if (!ext) continue;
      const dur = info.duration || 0;
      if (dur < 40 || dur > 3600) continue;
      if ((info.size || 0) < 250_000 || (info.size || 0) > 40_000_000) continue;
      const meta = info.extmetadata || {};
      const title =
        stripTags(meta.ObjectName?.value) ||
        page.title.replace(/^File:/, "").replace(/\.[a-z0-9]+$/i, "");
      if (!title || BLACKLIST.test(title)) continue;
      const license = stripTags(meta.LicenseShortName?.value) || "See Commons";
      if (/non-free|fair use/i.test(license)) continue;
      tracks.push({
        id: `cx${page.pageid}`,
        title,
        artist: stripTags(meta.Artist?.value).slice(0, 80),
        album: "Discovered on Commons",
        albumId: "discovered",
        genre: "Discovered",
        url: (info.url || "").split("?")[0],
        mime: info.mime,
        ext,
        size: info.size || 0,
        duration: Math.round(dur) || null,
        license,
        source: "wikimedia",
        pageUrl: info.descriptionurl || "",
      });
    }
    return Response.json(
      { tracks },
      { headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=86400" } }
    );
  } catch {
    return Response.json({ tracks: [], error: "search failed" }, { status: 200 });
  }
}
