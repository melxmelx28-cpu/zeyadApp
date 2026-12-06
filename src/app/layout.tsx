import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/Toast";
import { LibraryProvider } from "@/lib/library";
import { PlayerProvider } from "@/lib/player";
import { Sidebar, BottomNav } from "@/components/Nav";
import { PlayerBar } from "@/components/PlayerBar";
import { OfflineSetup } from "@/components/OfflineSetup";

export const metadata: Metadata = {
  title: "zeyadApp — Free Music, Anywhere",
  description:
    "zeyadApp is a free music streaming app with playlists, favorites, albums, offline downloads and a built-in music downloader. No subscriptions, no payments.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  applicationName: "zeyadApp",
};

export const viewport: Viewport = {
  themeColor: "#0b0b0e",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ToastProvider>
          <LibraryProvider>
            <PlayerProvider>
              <OfflineSetup />
              <Sidebar />
              <main className="main-content min-h-screen page-pad">
                {children}
              </main>
              <BottomNav />
              <PlayerBar />
            </PlayerProvider>
          </LibraryProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
