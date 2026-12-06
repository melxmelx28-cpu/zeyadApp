"use client";
import { huePair } from "@/lib/utils";

export function CoverArt({
  id,
  label,
  className = "",
  rounded = "rounded-md",
  showInitials = true,
}: {
  id: string;
  label: string;
  className?: string;
  rounded?: string;
  showInitials?: boolean;
}) {
  const [h1, h2] = huePair(id || label);
  const initials =
    (label || "z")
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "Z";
  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden ${rounded} ${className}`}
      style={{
        background: `linear-gradient(135deg, hsl(${h1},65%,42%), hsl(${h2},70%,24%))`,
      }}
      aria-hidden
    >
      {showInitials && (
        <span
          className="select-none font-bold text-white/85"
          style={{ fontSize: "min(38%, 3rem)", letterSpacing: "0.05em" }}
        >
          {initials}
        </span>
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 to-transparent" />
    </div>
  );
}
