import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFile, rm } from "node:fs/promises";

export interface UpstreamResponse {
  status: number;
  headers: Record<string, string>;
  stream: ReadableStream<Uint8Array> | null;
}

const DEFAULT_UA = "zeyadApp/1.0 (music app)";

/**
 * Fetch a URL with curl (streams body through child stdout).
 * Used as a robust fallback: the sandbox's DNS path breaks Node fetch intermittently
 * and some hosts (Wikimedia) block undici's TLS fingerprint.
 */
export function curlFetch(url: string, opts: { ua?: string; referer?: string; timeoutSec?: number; maxBytes?: number } = {}): Promise<UpstreamResponse> {
  const headerFile = join(tmpdir(), `zy-headers-${Date.now()}-${Math.random().toString(36).slice(2)}.txt`);
  const args = [
    "-sS",
    "-L",
    "--max-time", String(opts.timeoutSec ?? 300),
    "-A", opts.ua || DEFAULT_UA,
  ];
  if (opts.referer) args.push("-H", `Referer: ${opts.referer}`);
  args.push("-D", headerFile, "--", url);

  return new Promise<UpstreamResponse>((resolve, reject) => {
    const child = spawn("curl", args, { stdio: ["ignore", "pipe", "pipe"] });
    let settled = false;
    let received = 0;
    const maxBytes = opts.maxBytes ?? 300 * 1024 * 1024;

    const cleanup = async () => {
      try { await rm(headerFile, { force: true }); } catch {}
    };

    const fail = (msg: string) => {
      if (settled) return;
      settled = true;
      try { child.kill("SIGKILL"); } catch {}
      cleanup();
      reject(new Error(msg));
    };

    // wait for response headers, then resolve with a streaming body
    let polls = 0;
    const pollHeaders = async () => {
      while (!settled) {
        try {
          const text = await readFile(headerFile, "utf8");
          if (text.trim()) {
            const blocks = text.split(/\r?\n\r?\n/);
            const last = blocks[blocks.length - 1] || text;
            const lines = last.split(/\r?\n/);
            let status = 0;
            for (const line of lines) {
              const m = line.match(/^HTTP\/[\d.]+\s+(\d+)/);
              if (m) status = parseInt(m[1], 10);
            }
            const headers: Record<string, string> = {};
            for (const line of lines) {
              const idx = line.indexOf(":");
              if (idx > 0) {
                const k = line.slice(0, idx).trim().toLowerCase();
                const v = line.slice(idx + 1).trim();
                if (k) headers[k] = v;
              }
            }
            const stream = new ReadableStream<Uint8Array>({
              start(controller) {
                child.stdout!.on("data", (chunk: Buffer) => {
                  received += chunk.length;
                  if (received > maxBytes) {
                    child.kill("SIGKILL");
                    try { controller.error(new Error("too large")); } catch {}
                    return;
                  }
                  try { controller.enqueue(new Uint8Array(chunk)); } catch {}
                });
                child.stdout!.on("end", () => {
                  try { controller.close(); } catch {}
                });
                child.stderr!.on("data", () => {});
                child.on("error", () => {
                  try { controller.error(new Error("curl error")); } catch {}
                });
              },
              cancel() {
                try { child.kill("SIGKILL"); } catch {}
              },
            });
            child.on("error", () => fail("curl spawn error"));
            settled = true;
            resolve({ status, headers, stream });
            cleanup();
            return;
          }
        } catch {
          // file not written yet
        }
        polls++;
        if (polls > 600) return fail("upstream did not respond in 30s");
        await new Promise((r) => setTimeout(r, 50));
      }
    };
    void pollHeaders();

    child.on("exit", (code) => {
      if (!settled) fail(`curl exited (${code}) before responding`);
      else cleanup();
    });
    child.on("error", (e) => fail(e.message));
  });
}

/** Small response fetch via curl (JSON/text). Falls back seamlessly for throttled hosts. */
export async function curlText(url: string, ua = DEFAULT_UA, timeoutSec = 30): Promise<string> {
  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const execFileP = promisify(execFile);
  const { stdout } = await execFileP("curl", ["-sS", "--max-time", String(timeoutSec), "-A", ua, "-H", "Accept: application/json", url], {
    maxBuffer: 64 * 1024 * 1024,
  });
  return stdout;
}
