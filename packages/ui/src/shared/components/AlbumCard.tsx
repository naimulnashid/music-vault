import type { ReactNode } from "react";
import { Play } from "lucide-react";
import { motion } from "motion/react";
import type { Album } from "@musicvault/core";
import type { Track } from "@app/types";
import { usePlayerStore } from "@app/store/playerStore";
import { useSettingsStore } from "@app/store/settingsStore";
import { useUiStore } from "@app/store/uiStore";
import { AlbumArt } from "@app/components/AlbumArt";

/** Responsive card grid used for albums, artists and groups. */
export function CardGrid({ children, min = 168 }: { children: ReactNode; min?: number }) {
  return (
    <div className="grid gap-x-4 gap-y-6" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))` }}>
      {children}
    </div>
  );
}

/** Staggered fade-up for the first screenful of cards only. */
export function cardMotion(index: number) {
  return {
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.35, delay: Math.min(index, 18) * 0.025, ease: [0.16, 1, 0.3, 1] as const },
  };
}

/** Round play button that floats up over a card's artwork on hover; `name` is what it plays. */
export function CardPlayButton({ tracks, name }: { tracks: Track[]; name: string }) {
  const playQueue = usePlayerStore((s) => s.playQueue);
  const setShuffle = useSettingsStore((s) => s.setShuffle);
  return (
    <button
      title="Play"
      aria-label={`Play ${name}`}
      onClick={() => {
        setShuffle(false);
        playQueue(tracks, 0);
      }}
      className="absolute z-10 right-2.5 bottom-2.5 w-11 h-11 rounded-full bg-accent-fill text-on-accent flex items-center justify-center shadow-[0_8px_20px_-6px_rgb(0_0_0/0.6)] opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 focus-visible:opacity-100 focus-visible:translate-y-0 touch:opacity-100 touch:translate-y-0 transition-[opacity,transform] duration-200 hover:scale-105 active:scale-95"
    >
      <Play className="w-5 h-5 fill-current translate-x-[1px]" strokeWidth={0} />
    </button>
  );
}

export function AlbumCard({ album, index = 0, showArtist = true }: { album: Album<Track>; index?: number; showArtist?: boolean }) {
  const showAlbum = useUiStore((s) => s.showAlbum);
  const year = album.tracks.find((t) => t.year)?.year;
  return (
    <motion.div {...cardMotion(index)} className="group relative min-w-0">
      <div className="relative rounded-control overflow-hidden mb-3 bg-surface-hover">
        <AlbumArt
          track={album.tracks[0]}
          thumb
          className="w-full aspect-square object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors duration-200" />
        <CardPlayButton tracks={album.tracks} name={album.album || "Unknown album"} />
      </div>
      <button onClick={() => showAlbum(album.key)} className="mv-card-link block w-full text-left text-small font-semibold truncate">
        {album.album || "Unknown album"}
      </button>
      <div className="text-caption text-text-dim truncate mt-0.5">
        {showArtist ? album.artist : `${album.tracks.length} ${album.tracks.length === 1 ? "song" : "songs"}`}
        {year ? ` • ${year}` : ""}
      </div>
    </motion.div>
  );
}
