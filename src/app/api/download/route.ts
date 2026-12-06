import { NextRequest } from "next/server";
import dns from "node:dns/promises";
import net from "node:net";
import { curlFetch, type UpstreamResponse } from "@/lib/upstream";

// Vercel serverless limit (Hobby allows up to 60s); ignored when self-hosted.
export const maxDuration = 60;

const MAX_BYTES = 300 * 1024 * 1024; // 300 MB
const UA = "zeyadApp/1.0 (music downloader)";

const AUDIO_EXT =
  /\.(mp3|ogg|oga|opus|flac|wav|m4a|aac|webm|mp4)(\?|#|$)/i;

function ipToLong(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4 || parts.some((p) => !/^\d+$/.test(p))) return null;
  return parts.reduce((acc, p) => acc * 256 + parseInt(p, 10), 0);
}

function isPrivateAddr(ip: string): boolean {
  if (ip.includes(":")) {
    const v = ip.toLowerCase();
    return (
      v === "::1" ||
      v.startsWith("fc") ||
      v.startsWith("fd") ||
      v.startsWith("fe80") ||
      /^::ffff:(127|10|172|192)\./.test(v)
    );
  }
  const l = ipToLong(ip);
  if (l === null) return true;
  const privateRanges: [number, number][] = [
    [ipToLong("0.0.0.0")!, ipToLong("0.255.255.255")!],
    [ipToLong("10.0.0.0")!, ipToLong("10.255.255.255")!],
    [ipToLong("127.0.0.0")!, ipToLong("127.255.255.255")!],
    [ipToLong("169.254.0.0")!, ipToLong("169.254.255.255")!],
    [ipToLong("172.16.0.0")!, ipToLong("172.31.255.255")!],
    [ipToLong("192.168.0.0")!, ipToLong("192.168.255.255")!],
  ];
  return privateRanges.some(([a, b]) => l >= a && l <= b);
}

async function isPublicHost(hostname: string): Promise<boolean> {
  if (net.isIP(hostname)) return !isPrivateAddr(hostname);
  try {
    const addrs = await dns.lookup(hostname, { all: true });
    if (!addrs.length) return false;
    return addrs.every((a) => !isPrivateAddr(a.address));
  } catch {
    // DNS path may be broken in restricted environments — fall back to curl, which
    // resolves DNS itself. The SSRF guard still applies to literal IPs.
    return !net.isIP(hostname);
  }
}

function jsonError(error: string, status = 400, hint?: string) {
  return Response.json({ ok: false, error, hint }, { status });
}

export async function POST(req: NextRequest) {
  let url: string;
  try {
    const body = (await req.json()) as { url?: string };
    url = (body.url || "").trim();
  } catch {
    return jsonError("Invalid request body");
  }

  if (!/^https?:\/\//i.test(url)) {
    return jsonError("URL must start with http:// or https://", 400, "Paste a direct link to an audio file (mp3, ogg, flac, wav…).");
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return jsonError("Invalid URL");
  }

  if (!(await isPublicHost(parsed.hostname))) {
    return jsonError("This host is not allowed for security reasons", 403);
  }

  // ---- fetch upstream: node fetch first, curl as robust fallback ----
  let upstream: UpstreamResponse | null = null;
  let lastError = "";
  try {
    const res = await fetch(parsed.toString(), {
      headers: { "User-Agent": UA, Referer: parsed.origin, Accept: "*/*" },
      redirect: "follow",
      signal: AbortSignal.timeout(180000),
    });
    upstream = {
      status: res.status,
      headers: Object.fromEntries(res.headers.entries()),
      stream: res.body,
    };
  } catch (e) {
    lastError = e instanceof Error ? e.message : String(e);
  }
  if (!upstream || upstream.status === 0 || (upstream.status >= 500 && upstream.status < 600) || upstream.status === 403) {
    try {
      const viaCurl = await curlFetch(parsed.toString(), {
        ua: UA,
        referer: parsed.origin,
        timeoutSec: 300,
        maxBytes: MAX_BYTES,
      });
      if (viaCurl.status > 0) upstream = viaCurl;
    } catch (e) {
      lastError += " | curl: " + (e instanceof Error ? e.message : String(e));
    }
  }

  if (!upstream || upstream.status === 0) {
    console.error("[download proxy] all transports failed:", lastError);
    return jsonError(
      "The server could not reach that URL",
      502,
      "The host may be blocked or offline. Try a direct file link, or import a local file instead."
    );
  }
  if (upstream.status >= 400) {
    upstream.stream?.cancel?.();
    return jsonError(`Upstream responded with HTTP ${upstream.status}`, 502, upstream.status === 404 ? "File not found at that URL." : undefined);
  }

  const ctype = upstream.headers["content-type"] || "";
  const disposition = upstream.headers["content-disposition"] || "";
  const urlExt = parsed.pathname.match(/\.([a-z0-9]{1,5})$/i)?.[1]?.toLowerCase();
  const looksAudio =
    /^audio\//i.test(ctype) ||
    ctype === "application/ogg" ||
    ctype === "application/octet-stream" ||
    AUDIO_EXT.test(parsed.pathname) ||
    AUDIO_EXT.test(disposition);
  const isHtml = /^text\/html/i.test(ctype);

  if (isHtml) {
    upstream.stream?.cancel?.();
    return jsonError(
      "That URL is a web page, not an audio file",
      422,
      "Paste a direct link ending in .mp3 / .ogg / .flac etc. (For Archive.org: open the item, right-click a file and copy its link.)"
    );
  }
  if (!looksAudio && /^(text\/|application\/(json|xml|pdf|zip|xhtml))/i.test(ctype)) {
    upstream.stream?.cancel?.();
    return jsonError(`Unsupported content type: ${ctype}`, 415);
  }

  const declaredLength = parseInt(upstream.headers["content-length"] || "0", 10);
  if (declaredLength > MAX_BYTES) {
    upstream.stream?.cancel?.();
    return jsonError("File exceeds the 300 MB limit", 413);
  }

  const reader = upstream.stream?.getReader();
  if (!reader) return jsonError("Empty response from upstream", 502);

  let sent = 0;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) {
        controller.close();
        return;
      }
      sent += value.byteLength;
      if (sent > MAX_BYTES) {
        await reader.cancel().catch(() => {});
        controller.error(new Error("too large"));
        return;
      }
      controller.enqueue(value);
    },
    cancel() {
      return reader.cancel().catch(() => {});
    },
  });

  const mime = ctype && !/^text\//i.test(ctype) ? ctype.split(";")[0] : urlExt === "mp3" ? "audio/mpeg" : `audio/${urlExt || "mpeg"}`;
  const filename =
    decodeURIComponent(
      (disposition.match(/filename\*?=(?:UTF-8''|")?([^";]+)/i)?.[1] || parsed.pathname.split("/").pop() || "track")
        .replace(/"/g, "")
    ) || "track";

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Content-Disposition": `attachment; filename="${filename.replace(/[\\/:*?"<>|]/g, "_")}"`,
      "Cache-Control": "no-store",
      "X-Zyl-Content-Type": mime,
      "X-Zyl-Length": declaredLength ? String(declaredLength) : "0",
      "X-Zyl-Ext": urlExt || (mime.split("/")[1]?.replace("x-", "") || "mp3"),
    },
  });
}

export function GET() {
  return jsonError("Use POST with JSON body {url}", 405);
}
