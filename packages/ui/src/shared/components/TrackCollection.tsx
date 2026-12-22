import { memo, useCallback, useEffect, useState, type ReactNode } from "react";
import { FileSpreadsheet, LayoutGrid, List, ListRestart, MoreVertical, Pause, Play } from "lucide-react";
import type { Track } from "@app/types";
import { usePlayerStore } from "@app/store/playerStore";
import { useVirtualRows } from "../hooks/useVirtualRows";
import { AlbumArt } from "@app/components/AlbumArt";
import { ExportCsvDialog } from "./ExportCsvDialog";
import { NowPlayingBars } from "./NowPlayingBars";
import { TrackList } from "./TrackList";
import { useTrackMenu } from "./TrackMenu";
import { anchorFromElement, type MenuAnchor } from "./ui/Menu";
import { Button } from "./ui/Button";
import { LIBRARY_SORT_ID, OWN_ORDER, RangeMenu, TRACK_COLUMNS, useSortedTracks } from "@musicvault/ui";

export type ViewMode = "list" | "covers";

/** The list/cover choice per page, remembered on this device only. */
export function useViewMode(page: string): [ViewMode, (mode: ViewMode) => void] {
  const key = `mv.view.${page}`;
  const read = useCallback((): ViewMode => {
    try {
      return localStorage.getItem(key) === "covers" ? "covers" : "list";
    } catch {
      return "list";
    }
  }, [key]);
  const [mode, setMode] = useState<ViewMode>(read);
  useEffect(() => setMode(read()), [read]);
  const set = (next: ViewMode) => {
    setMode(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      // Storage blocked: the choice lasts until the page closes.
    }
  };
  return [mode, set];
}

export function ViewToggle({ mode, onChange }: { mode: ViewMode; onChange: (mode: ViewMode) => void }) {
  const button = (value: ViewMode, title: string, icon: ReactNode) => (
    <button
      onClick={() => onChange(value)}
      title={title}
      aria-label={title}
      aria-pressed={mode === value}
      className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
        mode === value ? "bg-border-strong text-text" : "text-text-dim hover:text-text hover:bg-surface-hover"
      }`}
    >
      {icon}
    </button>
  );
  return (
    <div className="flex items-center gap-1 shrink-0">
      {button("list", "List view", <List className="w-4 h-4" />)}
      {button("covers", "Cover view", <LayoutGrid className="w-4 h-4" />)}
    </div>
  );
}

const MIN_CARD = 160;
const GAP_X = 16;
const GAP_Y = 24;
/** Title and artist lines under the square cover. */
const CAPTION = 50;

/**
 * Songs as cover cards, windowed by rows like TrackList so a whole library
 * stays smooth. Clicking a card plays the list from that song.
 */
function SongGrid({ tracks }: { tracks: Track[] }) {
  const currentId = usePlayerStore((s) => s.currentTrack?.id);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const playQueue = usePlayerStore((s) => s.playQueue);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const { openMenu, menu } = useTrackMenu();

  const [width, setWidth] = useState(0);
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, [el]);

  const columns = Math.max(2, Math.floor((width + GAP_X) / (MIN_CARD + GAP_X)));
  const cardWidth = width > 0 ? (width - GAP_X * (columns - 1)) / columns : MIN_CARD;
  const rowHeight = Math.round(cardWidth + CAPTION + GAP_Y);
  const rows = Math.ceil(tracks.length / columns);
  const { listRef, start, end, padTop, padBottom } = useVirtualRows(rows, rowHeight);

  const ref = useCallback(
    (node: HTMLElement | null) => {
      setEl(node);
      listRef(node);
    },
    [listRef],
  );

  const play = (index: number) => {
    if (tracks[index].id === currentId) togglePlay();
    else playQueue(tracks, index);
  };

  return (
    <div ref={ref} className="px-6 md:px-8 pb-10">
      <div style={{ height: padTop }} />
      <div className="grid" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, columnGap: GAP_X }}>
        {tracks.slice(start * columns, end * columns).map((track, i) => (
          <SongCard
            key={track.id}
            track={track}
            index={start * columns + i}
            height={rowHeight}
            isCurrent={track.id === currentId}
            isPlaying={isPlaying}
            onPlay={play}
            onMenu={openMenu}
          />
        ))}
      </div>
      <div style={{ height: padBottom }} />
      {menu}
    </div>
  );
}

const SongCard = memo(function SongCard({
  track,
  index,
  height,
  isCurrent,
  isPlaying,
  onPlay,
  onMenu,
}: {
  track: Track;
  index: number;
  height: number;
  isCurrent: boolean;
  isPlaying: boolean;
  onPlay: (index: number) => void;
  onMenu: (anchor: MenuAnchor, track: Track) => void;
}) {
  return (
    <div
      style={{ height }}
      className="group min-w-0"
      onContextMenu={(e) => {
        e.preventDefault();
        onMenu({ x: e.clientX, y: e.clientY }, track);
      }}
    >
      <button onClick={() => onPlay(index)} className="relative block w-full rounded-control overflow-hidden bg-surface-hover" title={track.title}>
        <AlbumArt
          track={track}
          thumb
          className="w-full aspect-square object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors duration-200" />
        {isCurrent && (
          <span className="absolute left-2.5 bottom-2.5 px-2 py-1.5 rounded-full bg-black/60 text-accent group-hover:opacity-0 transition-opacity">
            <NowPlayingBars playing={isPlaying} />
          </span>
        )}
        <span className="absolute right-2.5 bottom-2.5 w-11 h-11 rounded-full bg-accent-fill text-on-accent flex items-center justify-center shadow-[0_8px_20px_-6px_rgb(0_0_0/0.6)] opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-[opacity,transform] duration-200">
          {isCurrent && isPlaying ? (
            <Pause className="w-5 h-5 fill-current" strokeWidth={0} />
          ) : (
            <Play className="w-5 h-5 fill-current translate-x-[1px]" strokeWidth={0} />
          )}
        </span>
      </button>
      <div className="flex items-start gap-1 mt-2.5">
        <div className="min-w-0 flex-1">
          <div className={`text-small font-semibold truncate ${isCurrent ? "text-accent" : ""}`}>{track.title}</div>
          <div className="text-caption text-text-dim truncate mt-0.5">{track.artist}</div>
        </div>
        <button
          onClick={(e) => onMenu(anchorFromElement(e.currentTarget), track)}
          title="More"
          className="shrink-0 w-7 h-7 -mr-1 rounded-full flex items-center justify-center text-text-dim hover:text-text hover:bg-surface-hover opacity-0 group-hover:opacity-100 focus-visible:opacity-100 touch:opacity-100 transition-opacity"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
});

/**
 * A page's songs as a list or as covers, with the toggle in a bar above.
 * `toolbar` sits at the bar's start (a heading). The list sorts by its column
 * headers and the covers by a menu, which share one sort; a list with an order
 * of its own gets a button back to it. The list keeps
 * every TrackList feature; covers are for browsing and playing. The bar also
 * exports the list, as shown and in its order, to CSV.
 */
export function TrackCollection({
  page,
  name,
  tracks,
  sortId,
  orderLabel = "Original order",
  toolbar,
  draggable,
  ...listProps
}: {
  page: string;
  /** The list's name as the page shows it; names the exported file. */
  name: string;
  tracks: Track[];
  /** Names this list's sort; the page's Play button uses the same one. */
  sortId: string;
  /** What the list's own order is called. */
  orderLabel?: string;
  toolbar?: ReactNode;
} & Omit<Parameters<typeof TrackList>[0], "tracks" | "sort" | "onSort" | "numbers">) {
  const [mode, setMode] = useViewMode(page);
  const [exporting, setExporting] = useState(false);
  const { sort, sorted, setSort } = useSortedTracks(tracks, sortId);
  const ownOrder = sortId !== LIBRARY_SORT_ID;
  return (
    <>
      <div className="px-6 md:px-8 pb-3 flex items-center gap-3">
        <div className="min-w-0 flex-1">{toolbar}</div>
        <div className="flex items-center gap-1 shrink-0">
          {mode === "covers" ? (
            <label className="flex items-center gap-2 mr-2">
              <span className="text-caption font-semibold text-text-faint">Sort by</span>
              <RangeMenu
                label="Sort songs by"
                options={ownOrder ? [{ value: "order", label: orderLabel }, ...TRACK_COLUMNS] : TRACK_COLUMNS}
                value={sort.key}
                onChange={(value) => {
                  const column = TRACK_COLUMNS.find((c) => c.value === value);
                  setSort(column ? { key: column.value, dir: column.start } : OWN_ORDER);
                }}
              />
            </label>
          ) : (
            ownOrder &&
            sort.key !== "order" && (
              <Button size="sm" variant="ghost" icon={<ListRestart className="w-4 h-4" />} onClick={() => setSort(OWN_ORDER)}>
                {orderLabel}
              </Button>
            )
          )}
          <button
            onClick={() => setExporting(true)}
            title="Export (CSV)"
            aria-label="Export (CSV)"
            className="w-8 h-8 rounded-full flex items-center justify-center text-text-dim hover:text-text hover:bg-surface-hover transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4" />
          </button>
          <span className="w-px h-4 mx-1 bg-border-strong" />
          <ViewToggle mode={mode} onChange={setMode} />
        </div>
      </div>
      <ExportCsvDialog open={exporting} onClose={() => setExporting(false)} tracks={sorted} listName={name} />
      {mode === "covers" ? (
        <SongGrid tracks={sorted} />
      ) : (
        // Dragging sets the list's own order, so only that order can be dragged.
        <TrackList tracks={sorted} sort={sort} onSort={setSort} draggable={draggable && sort.key === "order"} {...listProps} />
      )}
    </>
  );
}
