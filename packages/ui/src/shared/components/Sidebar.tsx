import { useMemo, useState, type ReactNode } from "react";
import { BarChart3, ChevronDown, Disc3, Download, Library, ListFilterPlus, Plus, X } from "lucide-react";
import { motion } from "motion/react";
import { useLibraryStore } from "@app/store/libraryStore";
import { useUiStore } from "@app/store/uiStore";
import { SMART_PLAYLISTS, collectionKey, sortPlaylists, type SmartDef } from "@musicvault/core";
import { SMART_ICONS, type IconType } from "./smartIcons";
import { CustomCover } from "@app/components/CustomCover";
import { useCoverContextMenu } from "./CollectionCoverMenu";
import { useCollectionCoverStore } from "../store/collectionCoverStore";
import type { Playlist } from "@app/types";
import { AlbumArt, artKeyOf } from "@app/components/AlbumArt";
import { Logo } from "./Logo";
import { SmartPlaylistDialog } from "./SmartPlaylistDialog";
import { Dialog } from "./ui/Dialog";

type Icon = IconType;

export function Sidebar({ collapsed = false }: { collapsed?: boolean }) {
  const allPlaylists = useLibraryStore((s) => s.playlists);
  const playlists = useMemo(() => sortPlaylists(allPlaylists), [allPlaylists]);
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const mainView = useUiStore((s) => s.mainView);
  const activePlaylistId = useUiStore((s) => s.activePlaylistId);
  const smartKey = useUiStore((s) => s.smartKey);
  const showTracks = useUiStore((s) => s.showTracks);
  const showAlbums = useUiStore((s) => s.showAlbums);
  const showSmart = useUiStore((s) => s.showSmart);
  const showPlaylist = useUiStore((s) => s.showPlaylist);
  const showStats = useUiStore((s) => s.showStats);
  const showDownloads = useUiStore((s) => s.showDownloads);
  const setSidebarOpen = useUiStore((s) => s.setSidebarOpen);

  const [creating, setCreating] = useState(false);
  const [smartDialog, setSmartDialog] = useState(false);
  const [name, setName] = useState("");

  const cancelCreate = () => {
    setCreating(false);
    setName("");
  };

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (trimmed && creating) {
      showPlaylist(await createPlaylist(trimmed));
    }
    setName("");
    setCreating(false);
  };

  const nav: { label: string; icon: Icon; active: boolean; onClick: () => void }[] = [
    { label: "Library", icon: Library, active: mainView === "tracks", onClick: showTracks },
    { label: "Albums", icon: Disc3, active: mainView === "albums" || mainView === "album", onClick: showAlbums },
    {
      label: "Statistics",
      icon: BarChart3,
      active: mainView === "stats" || mainView === "recap" || mainView === "heatmap",
      onClick: showStats,
    },
    { label: "Downloads", icon: Download, active: mainView === "downloads", onClick: showDownloads },
  ];

  const smartItem = (sp: SmartDef) => (
    <NavItem
      key={sp.key}
      icon={SMART_ICONS[sp.key]}
      label={sp.label}
      active={mainView === "smart" && smartKey === sp.key}
      onClick={() => showSmart(sp.key)}
      compact
    />
  );

  // The same fields in the open sidebar and in the folded one's dialog.
  const createFields = (
    <>
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") cancelCreate();
        }}
        placeholder="Playlist name"
        aria-label="Playlist name"
        className="mv-field"
      />
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={!name.trim()}
          className="flex-1 h-8 rounded-full text-small font-semibold bg-accent-fill text-on-accent hover:shadow-[0_0_0_4px_var(--accent-glow)] transition-shadow disabled:opacity-40"
        >
          Create
        </button>
        <button
          type="button"
          onClick={cancelCreate}
          className="flex-1 h-8 rounded-full text-small font-semibold bg-surface-hover hover:bg-border-strong transition-colors"
        >
          Cancel
        </button>
      </div>
    </>
  );

  if (collapsed) {
    return (
      // Less the 1px edge its column draws, so the rail is the token's width in all.
      <div className="w-[calc(var(--side-w-collapsed)-1px)] h-full">
        {/* No scrollbar: its gutter would push the icons off the bar's centre line. */}
        <nav className="h-full overflow-y-auto [scrollbar-width:none] flex flex-col items-center gap-1 pt-1 pb-3">
          {nav.map((item) => (
            <RailButton key={item.label} {...item} />
          ))}
          <RailDivider />
          <RailButton label="New playlist" icon={Plus} onClick={() => setCreating(true)} />
          <RailButton label="New smart playlist" icon={ListFilterPlus} onClick={() => setSmartDialog(true)} />
          <RailDivider />
          {SMART_PLAYLISTS.filter((sp) => sp.kind === "group").map((sp) => (
            <RailButton
              key={sp.key}
              label={sp.label}
              icon={SMART_ICONS[sp.key]}
              active={mainView === "smart" && smartKey === sp.key}
              onClick={() => showSmart(sp.key)}
            />
          ))}
          {playlists.length > 0 && <RailDivider />}
          {playlists.map((p) => (
            <RailPlaylist
              key={p.id}
              playlist={p}
              active={mainView === "playlist" && activePlaylistId === p.id}
              onClick={() => showPlaylist(p.id)}
            />
          ))}
        </nav>
        <Dialog open={creating} onClose={cancelCreate} title="New playlist" widthClass="max-w-sm">
          <form
            className="px-5 pb-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void handleCreate();
            }}
          >
            {createFields}
          </form>
        </Dialog>
        <SmartPlaylistDialog open={smartDialog} onClose={() => setSmartDialog(false)} />
      </div>
    );
  }

  return (
    <div className="w-(--side-w) h-full flex flex-col bg-frame">
      {/* Drawer header (mobile only; desktop has the top bar). */}
      <div className="md:hidden h-16 px-4 flex items-center justify-between shrink-0">
        <Logo className="flex" />
        <button
          onClick={() => setSidebarOpen(false)}
          className="w-9 h-9 rounded-full flex items-center justify-center text-text-dim hover:text-text hover:bg-hover-fill"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-4 mv-quiet-scroll">
        <nav className="space-y-0.5 pt-1">
          {nav.map((item) => (
            <NavItem key={item.label} icon={item.icon} label={item.label} active={item.active} onClick={item.onClick} />
          ))}
        </nav>

        <div className="my-4 mx-3 h-px bg-border" />

        <div className="flex flex-col gap-2 px-1">
          <button
            onClick={() => setCreating(true)}
            className="h-10 flex items-center justify-center gap-2 rounded-full bg-surface-hover border border-control-edge hover:bg-border-strong text-small font-semibold transition-[background-color,transform] active:scale-[0.97]"
          >
            <Plus className="w-4 h-4" /> New playlist
          </button>
          <button
            onClick={() => setSmartDialog(true)}
            className="h-10 flex items-center justify-center gap-2 rounded-full bg-surface-hover border border-control-edge hover:bg-border-strong text-small font-semibold transition-[background-color,transform] active:scale-[0.97]"
          >
            <ListFilterPlus className="w-4 h-4" /> New smart playlist
          </button>
        </div>

        {creating && (
          <motion.form
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="px-1 mt-2 space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              void handleCreate();
            }}
            // Leaving the form (not moving to its own buttons) still saves a typed name.
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) void handleCreate();
            }}
          >
            {createFields}
          </motion.form>
        )}

        <Section title="Smart playlists" storageKey="mv.sidebar.smart" defaultOpen>
          {SMART_PLAYLISTS.filter((sp) => sp.kind === "list").map(smartItem)}
        </Section>
        <Section title="Browse" storageKey="mv.sidebar.browse">
          {SMART_PLAYLISTS.filter((sp) => sp.kind === "group").map(smartItem)}
        </Section>

        {playlists.length > 0 && (
          <>
            <div className="mt-5 mb-1 px-3 text-caption font-bold uppercase tracking-[0.08em] text-text-faint">
              Your playlists
            </div>
            <nav className="space-y-0.5">
              {playlists.map((p) => (
                <PlaylistItem
                  key={p.id}
                  playlist={p}
                  active={mainView === "playlist" && activePlaylistId === p.id}
                  onClick={() => showPlaylist(p.id)}
                />
              ))}
            </nav>
          </>
        )}
      </div>
      <SmartPlaylistDialog open={smartDialog} onClose={() => setSmartDialog(false)} />
    </div>
  );
}

/** A titled group that folds away; the choice is remembered on this device. */
function Section({
  title,
  storageKey,
  defaultOpen = false,
  children,
}: {
  title: string;
  storageKey: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved === null ? defaultOpen : saved === "1";
    } catch {
      return defaultOpen;
    }
  });
  const toggle = () => {
    setOpen(!open);
    try {
      localStorage.setItem(storageKey, open ? "0" : "1");
    } catch {
      // storage unavailable: the choice just doesn't persist
    }
  };
  return (
    <>
      <button
        onClick={toggle}
        aria-expanded={open}
        className="w-full mt-5 mb-1 px-3 flex items-center justify-between text-caption font-bold uppercase tracking-[0.08em] text-text-faint hover:text-text-dim transition-colors"
      >
        {title}
        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? "" : "-rotate-90"}`} />
      </button>
      {/* inert: a folded group's items are out of sight, so Tab must skip them too. */}
      <motion.nav
        initial={false}
        animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="overflow-hidden space-y-0.5"
        inert={!open}
      >
        {children}
      </motion.nav>
    </>
  );
}

function NavItem({
  icon: Icon,
  label,
  active,
  onClick,
  compact = false,
}: {
  icon: Icon;
  label: string;
  active: boolean;
  onClick: () => void;
  compact?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`relative w-full flex items-center gap-4 px-3 rounded-control text-small transition-colors duration-150 ${
        compact ? "h-9" : "h-11"
      } ${active ? "text-text font-semibold" : "text-text-dim hover:text-text hover:bg-hover-fill"}`}
    >
      {active && (
        <motion.span
          layoutId="sidebar-active"
          className="absolute inset-0 rounded-control bg-selected-fill"
          transition={{ type: "spring", stiffness: 500, damping: 40 }}
        />
      )}
      <Icon className={`relative w-5 h-5 shrink-0 ${active ? "text-accent" : ""}`} strokeWidth={active ? 2.2 : 1.8} />
      <span className="relative truncate">{label}</span>
    </button>
  );
}

/**
 * A playlist's small cover: the first song's artwork, else the first letter of
 * its name (smart playlists such as one per language read best by letter).
 */
function PlaylistCover({ playlist, className = "" }: { playlist: Playlist; className?: string }) {
  const custom = useCollectionCoverStore((s) => s.covers[collectionKey("playlist", playlist.id)]);
  const firstTrack = useLibraryStore((s) => {
    if (playlist.isSmart || playlist.trackIds.length === 0) return undefined;
    const first = s.tracks.find((t) => t.id === playlist.trackIds[0]);
    return first && artKeyOf(first) ? first : undefined;
  });
  if (custom) return <CustomCover coverKey={custom} className={`relative rounded-control shrink-0 ${className}`} />;
  if (firstTrack) {
    return <AlbumArt track={firstTrack} thumb className={`relative rounded-control object-cover shrink-0 ${className}`} />;
  }
  const label = coverLetters(playlist.name);
  return (
    <span
      className={`relative rounded-control shrink-0 flex items-center justify-center font-bold ${
        label.length > 1 ? "text-caption tracking-tight" : "text-body"
      } ${
        playlist.isSmart ? "bg-gradient-to-br from-accent/80 to-fuchsia-500/70 text-white" : "bg-surface-hover text-text-dim"
      } ${className}`}
    >
      {label}
    </span>
  );
}

/**
 * First letter of the name, plus the first letter of a bracketed qualifier:
 * "Bangla (Bangladesh)" → "B(B)", "Bangla (India)" → "B(I)".
 */
function coverLetters(name: string): string {
  const initial = (text: string) => [...text.trim()][0]?.toLocaleUpperCase() ?? "";
  const qualifier = /\(([^)]+)\)/.exec(name)?.[1];
  const head = initial(name.replace(/\([^)]*\)/g, "")) || initial(name) || "?";
  return qualifier && initial(qualifier) ? `${head}(${initial(qualifier)})` : head;
}

function RailDivider() {
  return <div className="my-2 w-10 h-px shrink-0 bg-border" />;
}

/** An icon on the collapsed rail; its name shows on hover. */
function RailButton({
  icon: Icon,
  label,
  active = false,
  onClick,
}: {
  icon: Icon;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`w-11 h-11 shrink-0 flex items-center justify-center rounded-control transition-colors ${
        active ? "bg-selected-fill text-text" : "text-text-dim hover:bg-hover-fill hover:text-text"
      }`}
    >
      <Icon className={`w-5 h-5 ${active ? "text-accent" : ""}`} strokeWidth={active ? 2.2 : 1.8} />
    </button>
  );
}

/** A playlist on the collapsed rail: its cover alone, with the same right-click menu. */
function RailPlaylist({ playlist, active, onClick }: { playlist: Playlist; active: boolean; onClick: () => void }) {
  const context = useCoverContextMenu(collectionKey("playlist", playlist.id));
  return (
    <>
      <button
        onClick={onClick}
        onContextMenu={context.onContextMenu}
        title={playlist.name}
        aria-label={playlist.name}
        className={`shrink-0 rounded-control p-1 transition-colors ${active ? "bg-selected-fill" : "hover:bg-hover-fill"}`}
      >
        <PlaylistCover playlist={playlist} className={`w-9 h-9 ${active ? "ring-2 ring-accent" : ""}`} />
      </button>
      {context.menu}
    </>
  );
}

function PlaylistItem({ playlist, active, onClick }: { playlist: Playlist; active: boolean; onClick: () => void }) {
  const context = useCoverContextMenu(collectionKey("playlist", playlist.id));
  return (
    <>
      <button
        onClick={onClick}
        onContextMenu={context.onContextMenu}
        className={`relative w-full flex items-center gap-3 h-12 px-2 rounded-control text-small text-left transition-colors duration-150 ${
          active ? "text-text font-semibold" : "text-text-dim hover:text-text hover:bg-hover-fill"
        }`}
      >
        {active && (
          <motion.span
            layoutId="sidebar-active"
            className="absolute inset-0 rounded-control bg-selected-fill"
            transition={{ type: "spring", stiffness: 500, damping: 40 }}
          />
        )}
        <PlaylistCover playlist={playlist} className="w-9 h-9" />
        <span className="relative min-w-0 flex-1">
          <span className="block truncate">{playlist.name}</span>
          <span className="block truncate text-caption font-normal text-text-faint">
            {playlist.isSmart
              ? "Smart playlist"
              : `${playlist.trackIds.length} ${playlist.trackIds.length === 1 ? "song" : "songs"}`}
          </span>
        </span>
      </button>
      {context.menu}
    </>
  );
}
