"use client";
import { useEffect, useRef, useState } from "react";
import { ClipboardPaste, FileDown, FileUp, Info } from "lucide-react";
import { useLibrary } from "@/lib/library";
import { useToast } from "@/components/Toast";
import { fmtBytes, parseFilename } from "@/lib/utils";

interface Job {
  id: string;
  url: string;
  status: "fetching" | "done" | "error";
  progress: number;
  message: string;
}

export default function DownloaderPage() {
  const lib = useLibrary();
  const { push } = useToast();
  const [url, setUrl] = useState("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = "zeyadApp — Downloader";
  }, []);

  const startJob = async (rawUrl: string) => {
    const target = rawUrl.trim();
    if (!/^https?:\/\//i.test(target)) {
      push("Paste a direct link starting with http:// or https://", "error");
      return;
    }
    const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setJobs((j) => [{ id: jobId, url: target, status: "fetching", progress: 0, message: "Connecting…" }, ...j]);
    setBusy(true);
    try {
      const res = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: target }),
      });
      if (!res.ok) {
        const info = await res.json().catch(() => ({}));
        const msg = info?.error || `HTTP ${res.status}`;
        throw new Error(msg + (info?.hint ? ` — ${info.hint}` : ""));
      }
      const mime = res.headers.get("x-zyl-content-type") || res.headers.get("content-type") || "audio/mpeg";
      if (/^text\/html/i.test(mime)) throw new Error("That URL is a web page, not an audio file");
      const total = parseInt(res.headers.get("x-zyl-length") || res.headers.get("content-length") || "0", 10);
      const ext = (res.headers.get("x-zyl-ext") || "mp3").replace(/[^a-z0-9]/gi, "");

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No data stream");
      const chunks: Uint8Array[] = [];
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.byteLength;
        const pct = total ? Math.min(99, Math.round((received / total) * 100)) : Math.min(99, Math.round(received / 1024 / 102));
        setJobs((js) => js.map((x) => (x.id === jobId ? { ...x, progress: pct, message: `${fmtBytes(received)}${total ? ` of ${fmtBytes(total)}` : ""}` } : x)));
      }
      const blob = new Blob(chunks as BlobPart[], { type: mime });

      // duration probe
      let duration: number | null = null;
      try {
        const probeUrl = URL.createObjectURL(blob);
        duration = await new Promise<number | null>((resolveP) => {
          const a = new Audio();
          a.preload = "metadata";
          a.onloadedmetadata = () => {
            if (a.duration === Infinity) {
              a.currentTime = 1e7;
              a.ontimeupdate = () => {
                a.ontimeupdate = null;
                resolveP(a.duration);
              };
            } else resolveP(a.duration);
          };
          a.onerror = () => resolveP(null);
          a.src = probeUrl;
          setTimeout(() => resolveP(isFinite(a.duration) ? a.duration : null), 8000);
        });
        URL.revokeObjectURL(probeUrl);
      } catch {}

      const fname = decodeURIComponent(target.split("?")[0].split("/").pop() || "track");
      const parsed = parseFilename(fname);
      const title = window.prompt("Title for this track:", parsed.title || "Downloaded track");
      if (title === null) {
        setJobs((js) => js.filter((x) => x.id !== jobId));
        return; // user cancelled
      }
      const artist = window.prompt("Artist (optional):", parsed.artist || "") || "";
      const { uid } = await import("@/lib/utils");
      const meta: import("@/lib/types").DownloadedTrack = {
        id: `d-${uid()}`,
        title,
        artist: artist || "Unknown artist",
        album: "Downloads",
        genre: "Music",
        sourceUrl: target,
        mime: mime.split(";")[0],
        ext,
        size: blob.size,
        duration,
        license: "From your URL",
        source: "offline",
        addedAt: Date.now(),
      };
      await lib.addRaw(meta, blob);
      setJobs((js) =>
        js.map((x) => (x.id === jobId ? { ...x, status: "done", progress: 100, message: `${fmtBytes(blob.size)} saved offline` } : x))
      );
      push(`Saved “${title}” to your offline library`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Download failed";
      setJobs((js) => js.map((x) => (x.id === jobId ? { ...x, status: "error", message: msg } : x)));
      push(msg, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="hero-gradient min-h-screen">
      <div className="mx-auto max-w-6xl px-4 pt-6 md:px-8">
        <h1 className="text-2xl font-extrabold md:text-3xl">Music downloader</h1>
        <p className="mt-1 max-w-2xl text-sm text-neutral-400">
          Paste a <strong>direct link to an audio file</strong> (a URL that ends in .mp3, .ogg, .flac, .wav, .m4a or .opus). The
          file is saved into your offline library and plays without internet. Free sources: Wikimedia Commons, Free
          Music Archive, Jamendo, archive.org items, podcast MP3s, your own uploads.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) void startJob(url);
          }}
          className="mt-5 flex flex-col gap-3 sm:flex-row"
        >
          <div className="relative flex-1">
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/song.mp3"
              className="w-full rounded-full border border-white/10 bg-white/[0.08] py-3 pl-4 pr-24 text-sm outline-none placeholder:text-neutral-500 focus:border-emerald-400/60"
              spellCheck={false}
              inputMode="url"
            />
            <button
              type="button"
              onClick={async () => {
                try {
                  const text = await navigator.clipboard.readText();
                  if (text) setUrl(text.trim());
                } catch {
                  push("Clipboard not available — paste manually", "info");
                }
              }}
              className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs text-neutral-200 hover:bg-white/20"
            >
              <ClipboardPaste size={13} /> Paste
            </button>
          </div>
          <button
            type="submit"
            disabled={busy || !url.trim()}
            className="flex items-center justify-center gap-2 rounded-full bg-emerald-500 px-6 py-3 text-sm font-bold text-black transition-transform hover:scale-[1.03] disabled:opacity-50"
          >
            <FileDown size={16} /> {busy ? "Downloading…" : "Download"}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-neutral-200 hover:border-emerald-400 hover:text-emerald-400"
          >
            <FileUp size={15} /> Or import files from this device
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="audio/*,.mp3,.ogg,.flac,.wav,.m4a,.opus"
            multiple
            hidden
            onChange={async (e) => {
              if (e.target.files?.length) {
                await lib.importFiles(e.target.files);
                e.target.value = "";
              }
            }}
          />
        </div>

        {/* jobs */}
        {jobs.length > 0 && (
          <div className="mt-6 space-y-2">
            {jobs.map((j) => (
              <div key={j.id} className="rounded-xl border border-white/10 bg-neutral-900/60 p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-sm text-neutral-200">{j.url}</span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      j.status === "done"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : j.status === "error"
                          ? "bg-red-500/20 text-red-300"
                          : "bg-white/10 text-neutral-300"
                    }`}
                  >
                    {j.status === "done" ? "Saved" : j.status === "error" ? "Failed" : "Fetching"}
                  </span>
                </div>
                {j.status === "fetching" && (
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-700">
                    <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${j.progress}%` }} />
                  </div>
                )}
                <p className="mt-1.5 truncate text-xs text-neutral-500">{j.message}</p>
              </div>
            ))}
          </div>
        )}

        <div className="mt-8 rounded-xl border border-white/10 bg-neutral-900/50 p-4 text-xs leading-relaxed text-neutral-400">
          <p className="mb-1.5 flex items-center gap-2 font-semibold text-neutral-200">
            <Info size={14} /> Good to know
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>zeyadApp only stores files you fetch — it never re-hosts or shares them.</li>
            <li>Some sites block direct downloads (CORS / hotlink protection). If a link fails, download the file in your browser first, then use “Import files from this device”.</li>
            <li>On Archive.org: open an item page → expand the file list → right-click an .mp3 → “Copy link address”, then paste it here.</li>
            <li>Downloaded songs appear in <b>Offline music</b> and can be exported back to your device at any time.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
