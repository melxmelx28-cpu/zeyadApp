export function fmtTime(sec: number | null | undefined): string {
  if (sec == null || !isFinite(sec) || sec < 0) return "--:--";
  const s = Math.floor(sec % 60);
  const m = Math.floor(sec / 60) % 60;
  const h = Math.floor(sec / 3600);
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  return `${h > 0 ? h + ":" : ""}${mm}:${String(s).padStart(2, "0")}`;
}

export function fmtBytes(n: number): string {
  if (!n) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

/** Deterministic hue pair from a string (for gradient cover art). */
export function huePair(seed: string): [number, number] {
  let h = 5381;
  for (const c of seed) h = ((h << 5) + h + c.charCodeAt(0)) | 0;
  const a = Math.abs(h) % 360;
  return [a, (a + 90 + (Math.abs(h >> 8) % 80)) % 360];
}

/**
 * Fisher-Yates shuffle. Pass a `seed` for a deterministic order — required
 * whenever the result is rendered during SSR/hydration, so server and client
 * produce the same sequence. Without a seed it behaves like before.
 */
export function shuffleArr<T>(arr: T[], seed?: string | number): T[] {
  const a = [...arr];
  let s: number;
  if (seed === undefined) {
    s = Math.floor(Math.random() * 0x7fffffff);
  } else if (typeof seed === "number") {
    s = seed | 0;
  } else {
    s = 0;
    for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) | 0;
  }
  const rand = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/** Extract "Title" / "Artist - Title" from a filename. */
export function parseFilename(name: string): { title: string; artist: string } {
  const base = name.replace(/\.[a-z0-9]{1,5}$/i, "").replace(/[_+]/g, " ").trim();
  const m = base.match(/^(.{2,40}?)\s*[-–—]\s*(.+)$/);
  if (m) return { artist: m[1].trim(), title: m[2].trim() };
  return { artist: "", title: base };
}

export function extFromUrlOrType(url: string, mime: string): string {
  const m = url.split("?")[0].match(/\.([a-z0-9]{1,5})$/i);
  if (m) return m[1].toLowerCase();
  const mm = mime.split("/")[1]?.split(";")[0];
  return mm && mm !== "octet-stream" ? mm.replace("x-", "") : "mp3";
}

export function isAudioMime(mime: string): boolean {
  return /^audio\//.test(mime) || mime === "application/ogg" || /^video\/(mp4|webm)$/.test(mime);
}

/** MediaSession artwork: gradient SVG data URL. */
export function coverDataUrl(seed: string, label: string): string {
  const [h1, h2] = huePair(seed);
  const initials = (label || "z")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h1},70%,45%)"/><stop offset="1" stop-color="hsl(${h2},70%,25%)"/></linearGradient></defs><rect width="256" height="256" fill="url(#g)"/><text x="128" y="148" font-family="system-ui,sans-serif" font-size="96" font-weight="700" fill="rgba(255,255,255,.85)" text-anchor="middle">${initials}</text></svg>`;
  return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
}
