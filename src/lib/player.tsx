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
import { useLibrary } from "./library";
import type { AnyTrack } from "./types";
import { coverDataUrl, shuffleArr } from "./utils";

export type RepeatMode = "off" | "all" | "one";

interface PlayerCtx {
  current: AnyTrack | null;
  queue: AnyTrack[]; // play order (shuffled view)
  sourceQueue: AnyTrack[]; // original order
  qi: number; // index in queue
  playing: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  contextLabel: string;
  buffered: number;
  playTracks: (tracks: AnyTrack[], startIndex?: number, label?: string) => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (t: number) => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  playNext: (t: AnyTrack) => void;
  addToQueue: (t: AnyTrack) => void;
  removeFromQueue: (idx: number) => void;
  jumpTo: (idx: number) => void;
  isCurrent: (t: AnyTrack) => boolean;
}

const Ctx = createContext<PlayerCtx | null>(null);

export function usePlayer(): PlayerCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePlayer outside provider");
  return ctx;
}

const LS = {
  vol: "zy-volume",
  shuffle: "zy-shuffle",
  repeat: "zy-repeat",
  recents: "zy-recents",
  durations: "zy-durations",
};

function readLS<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function pushRecent(id: string) {
  try {
    const recents: string[] = readLS(LS.recents, []);
    const next = [id, ...recents.filter((r) => r !== id)].slice(0, 50);
    localStorage.setItem(LS.recents, JSON.stringify(next));
  } catch {}
}

export function readRecents(): string[] {
  return readLS<string[]>(LS.recents, []);
}

export function cacheDuration(id: string, dur: number) {
  try {
    const map = readLS<Record<string, number>>(LS.durations, {});
    map[id] = Math.round(dur);
    localStorage.setItem(LS.durations, JSON.stringify(map));
  } catch {}
}

export function lookupDuration(id: string): number | null {
  const map = readLS<Record<string, number>>(LS.durations, {});
  return map[id] ?? null;
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const lib = useLibrary();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [current, setCurrent] = useState<AnyTrack | null>(null);
  const [sourceQueue, setSourceQueue] = useState<AnyTrack[]>([]);
  const [queue, setQueue] = useState<AnyTrack[]>([]);
  const [qi, setQi] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolState] = useState<number>(typeof window !== "undefined" ? readLS(LS.vol, 0.8) : 0.8);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState<boolean>(typeof window !== "undefined" ? readLS(LS.shuffle, false) : false);
  const [repeat, setRepeat] = useState<RepeatMode>(typeof window !== "undefined" ? readLS<RepeatMode>(LS.repeat, "off") : "off");
  const [contextLabel, setContextLabel] = useState("");
  const errorStreak = useRef(0);
  const skipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // create audio element
  const getAudio = useCallback(() => {
    if (!audioRef.current && typeof window !== "undefined") {
      const a = new Audio();
      a.preload = "auto";
      audioRef.current = a;
    }
    return audioRef.current!;
  }, []);

  // media element listeners
  useEffect(() => {
    const a = getAudio();
    const onTime = () => {
      setCurrentTime(a.currentTime);
      if (a.buffered.length) {
        try {
          const end = a.buffered.end(a.buffered.length - 1);
          setBuffered(end);
        } catch {}
      }
    };
    const onMeta = () => {
      let d = a.duration;
      if (!isFinite(d) || d === 0) {
        // WebM/Streams duration hack
        a.currentTime = 1e7;
        const fix = () => {
          a.removeEventListener("timeupdate", fix);
          d = a.duration;
          a.currentTime = 0;
          setDuration(isFinite(d) ? d : 0);
          if (current && isFinite(d)) cacheDuration(current.id, d);
        };
        a.addEventListener("timeupdate", fix);
        return;
      }
      setDuration(d);
      if (current && isFinite(d) && d > 0) cacheDuration(current.id, d);
    };
    const onEnded = () => handleEndedRef.current();
    const onErr = () => {
      if (!current) return;
      errorStreak.current += 1;
      setPlaying(false);
      if (errorStreak.current <= 3 && queue.length > 1) {
        if (skipTimer.current) clearTimeout(skipTimer.current);
        skipTimer.current = setTimeout(() => handleEndedRef.current(), 900);
      }
    };
    const onPlay = () => {
      setPlaying(true);
      errorStreak.current = 0;
    };
    const onPause = () => setPlaying(false);
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("loadedmetadata", onMeta);
    a.addEventListener("ended", onEnded);
    a.addEventListener("error", onErr);
    a.addEventListener("playing", onPlay);
    a.addEventListener("pause", onPause);
    return () => {
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("loadedmetadata", onMeta);
      a.removeEventListener("ended", onEnded);
      a.removeEventListener("error", onErr);
      a.removeEventListener("playing", onPlay);
      a.removeEventListener("pause", onPause);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, queue]);

  // volume sync
  useEffect(() => {
    const a = getAudio();
    a.volume = volume;
    a.muted = muted;
    localStorage.setItem(LS.vol, JSON.stringify(volume));
  }, [volume, muted, getAudio]);
  useEffect(() => {
    localStorage.setItem(LS.shuffle, JSON.stringify(shuffle));
    localStorage.setItem(LS.repeat, JSON.stringify(repeat));
  }, [shuffle, repeat]);

  const loadAndPlay = useCallback(
    async (t: AnyTrack) => {
      const a = getAudio();
      setCurrent(t);
      setCurrentTime(0);
      setDuration(t.duration || lookupDuration(t.id) || 0);
      pushRecent(t.id);
      let src: string;
      if (t.id.startsWith("d-")) {
        const url = await lib.blobUrl(t.id);
        if (!url) {
          // blob missing: remove and skip
          setPlaying(false);
          return;
        }
        src = url;
      } else {
        src = (t as { url: string }).url;
      }
      a.src = src;
      try {
        await a.play();
      } catch {
        // Autoplay or network hiccup — UI keeps paused state
      }
      // MediaSession
      if ("mediaSession" in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: t.title,
          artist: t.artist || "Unknown artist",
          album: t.album || "zeyadApp",
          artwork: [
            { src: coverDataUrl(t.id, t.album || t.title), sizes: "256x256", type: "image/svg+xml" },
          ],
        });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [getAudio, lib]
  );

  const playIndex = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= queue.length) return;
      setQi(idx);
      loadAndPlay(queue[idx]);
    },
    [queue, loadAndPlay]
  );

  const playTracks = useCallback(
    (tracks: AnyTrack[], startIndex = 0, label = "") => {
      if (!tracks.length) return;
      setSourceQueue(tracks);
      setContextLabel(label);
      let q = tracks;
      if (shuffle) {
        q = [tracks[startIndex], ...shuffleArr(tracks.filter((_, i) => i !== startIndex))];
        setQueue(q);
        setQi(0);
        loadAndPlay(q[0]);
      } else {
        setQueue(tracks);
        setQi(startIndex);
        loadAndPlay(tracks[startIndex]);
      }
    },
    [shuffle, loadAndPlay]
  );

  const handleEndedRef = useRef<() => void>(() => {});
  handleEndedRef.current = () => {
    const a = getAudio();
    if (repeat === "one") {
      a.currentTime = 0;
      void a.play();
      return;
    }
    const ni = qi + 1;
    if (ni < queue.length) {
      playIndex(ni);
    } else if (repeat === "all" && queue.length) {
      playIndex(0);
    } else {
      setPlaying(false);
    }
  };

  const next = useCallback(() => {
    if (!queue.length) return;
    handleEndedRef.current();
  }, [queue]);

  const prev = useCallback(() => {
    const a = getAudio();
    if (a.currentTime > 3) {
      a.currentTime = 0;
      return;
    }
    const pi = qi - 1;
    if (pi >= 0) playIndex(pi);
    else if (repeat === "all" && queue.length) playIndex(queue.length - 1);
    else a.currentTime = 0;
  }, [qi, queue, repeat, playIndex, getAudio]);

  const toggle = useCallback(() => {
    const a = getAudio();
    if (!current) return;
    if (a.paused) void a.play().catch(() => {});
    else a.pause();
  }, [current, getAudio]);

  const seek = useCallback(
    (t: number) => {
      const a = getAudio();
      if (!current) return;
      try {
        a.currentTime = Math.max(0, Math.min(t, duration || t));
        setCurrentTime(a.currentTime);
      } catch {}
    },
    [current, duration, getAudio]
  );

  const setVolume = useCallback((v: number) => {
    setVolState(Math.max(0, Math.min(1, v)));
    if (v > 0) setMuted(false);
  }, []);

  const toggleMute = useCallback(() => setMuted((m) => !m), []);

  const toggleShuffle = useCallback(() => {
    setShuffle((s) => {
      const nextShuffle = !s;
      if (!sourceQueue.length) return nextShuffle;
      if (nextShuffle) {
        const cur = queue[qi];
        const rest = sourceQueue.filter((t) => t.id !== cur?.id);
        const q = cur ? [cur, ...shuffleArr(rest)] : shuffleArr(sourceQueue);
        setQueue(q);
        setQi(cur ? 0 : -1);
      } else {
        const cur = queue[qi];
        setQueue(sourceQueue);
        setQi(cur ? sourceQueue.findIndex((t) => t.id === cur.id) : -1);
      }
      return nextShuffle;
    });
  }, [sourceQueue, queue, qi]);

  const cycleRepeat = useCallback(() => {
    setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off"));
  }, []);

  const playNext = useCallback(
    (t: AnyTrack) => {
      if (!current) {
        playTracks([t], 0, "Play next");
        return;
      }
      const src = [...sourceQueue];
      const q = [...queue];
      // insert after current in both views
      src.splice(src.findIndex((x) => x.id === current.id) + 1, 0, t);
      q.splice(qi + 1, 0, t);
      setSourceQueue(src);
      setQueue(q);
    },
    [current, sourceQueue, queue, qi, playTracks]
  );

  const addToQueue = useCallback(
    (t: AnyTrack) => {
      if (!current) {
        playTracks([t], 0, "Queue");
        return;
      }
      setSourceQueue((s) => [...s, t]);
      setQueue((q) => [...q, t]);
    },
    [current, playTracks]
  );

  const removeFromQueue = useCallback(
    (idx: number) => {
      if (idx === qi) return;
      setQueue((q) => q.filter((_, i) => i !== idx));
      setSourceQueue((s) => {
        const removed = queue[idx];
        const filtered = s.filter((t) => t.id !== removed?.id || s.indexOf(t) !== s.indexOf(removed));
        // keep it simple: remove first matching occurrence of that id beyond current
        return filtered;
      });
      if (idx < qi) setQi((i) => i - 1);
    },
    [queue, qi]
  );

  const jumpTo = useCallback((idx: number) => playIndex(idx), [playIndex]);

  const isCurrent = useCallback((t: AnyTrack) => current?.id === t.id, [current]);

  // debug/diagnostics hook (also used for support diagnostics)
  useEffect(() => {
    (window as unknown as { __zyAudioState?: () => unknown }).__zyAudioState = () => {
      const a = audioRef.current;
      if (!a) return "no audio element";
      return {
        src: a.src ? a.src.slice(-70) : "",
        paused: a.paused,
        t: Math.round(a.currentTime),
        dur: isFinite(a.duration) ? Math.round(a.duration) : -1,
        errCode: a.error?.code ?? null,
        readyState: a.readyState,
        networkState: a.networkState,
      };
    };
  }, [getAudio]);

  // MediaSession action handlers
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    try {
      ms.setActionHandler("play", () => toggle());
      ms.setActionHandler("pause", () => toggle());
      ms.setActionHandler("previoustrack", () => prev());
      ms.setActionHandler("nexttrack", () => next());
      ms.setActionHandler("seekbackward", () => seek(Math.max(0, currentTime - 10)));
      ms.setActionHandler("seekforward", () => seek(Math.min(duration, currentTime + 10)));
      ms.setActionHandler("seekto", (d) => {
        if (d.seekTime != null) seek(d.seekTime);
      });
    } catch {}
    return () => {
      try {
        ["play", "pause", "previoustrack", "nexttrack", "seekbackward", "seekforward", "seekto"].forEach((h) =>
          ms.setActionHandler(h as MediaSessionAction, null)
        );
      } catch {}
    };
  }, [toggle, prev, next, seek, currentTime, duration]);

  // playbackState
  useEffect(() => {
    if ("mediaSession" in navigator) {
      navigator.mediaSession.playbackState = playing ? "playing" : "paused";
    }
  }, [playing]);

  const value = useMemo<PlayerCtx>(
    () => ({
      current,
      queue,
      sourceQueue,
      qi,
      playing,
      currentTime,
      duration,
      volume,
      muted,
      shuffle,
      repeat,
      contextLabel,
      buffered,
      playTracks,
      toggle,
      next,
      prev,
      seek,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      playNext,
      addToQueue,
      removeFromQueue,
      jumpTo,
      isCurrent,
    }),
    [
      current, queue, sourceQueue, qi, playing, currentTime, duration, volume, muted,
      shuffle, repeat, contextLabel, buffered, playTracks, toggle, next, prev, seek,
      setVolume, toggleMute, toggleShuffle, cycleRepeat, playNext, addToQueue,
      removeFromQueue, jumpTo, isCurrent,
    ]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
