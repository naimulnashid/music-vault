import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, Library, ListMusic } from "lucide-react";
import {
  DEFAULT_EXPORT_FIELDS,
  EXPORT_FIELDS,
  EXPORT_FIELD_GROUPS,
  SMART_PLAYLISTS,
  computeSmartGroups,
  computeSmartTracks,
  csvFileName,
  exportFieldsFrom,
  tracksToCsv,
} from "@musicvault/core";
import { LIBRARY_SORT_ID, OWN_ORDER, sortTracks, useTrackSortStore } from "@musicvault/ui";
import type { Track } from "@app/types";
import { useLibraryStore } from "@app/store/libraryStore";
import { useHistoryStore } from "../store/historyStore";
import { emitAppError } from "../lib/errorBus";
import { tracksOfPlaylist } from "../lib/smartEval";
import { saveCsv } from "@app/lib/saveCsv";
import { Dialog } from "./ui/Dialog";
import { Button } from "./ui/Button";
import { Menu, anchorFromElement, type MenuAnchor, type MenuEntry } from "./ui/Menu";
import { SMART_ICONS, type IconType } from "./smartIcons";

/** The columns last exported, remembered on this device. */
const FIELDS_KEY = "mv.export.fields";

function loadFields(): string[] {
  try {
    return exportFieldsFrom(JSON.parse(localStorage.getItem(FIELDS_KEY) ?? "null"));
  } catch {
    return [...DEFAULT_EXPORT_FIELDS];
  }
}

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((k) => b.includes(k));

const SMART_LISTS = SMART_PLAYLISTS.filter((s) => s.kind === "list");
const BROWSE = SMART_PLAYLISTS.filter((s) => s.kind === "group");

/**
 * The lists that can be exported: the library, the built-in smart playlists,
 * every list under Browse and the user's playlists. A list's id is its page's
 * sort id, so the file comes out in the order that page shows.
 */
function useExportList(open: boolean, listId: string, setListId: (id: string) => void) {
  const tracks = useLibraryStore((s) => s.tracks);
  const playlists = useLibraryStore((s) => s.playlists);
  const recentIds = useHistoryStore((s) => s.recentIds);
  const playCounts = useHistoryStore((s) => s.playCounts);
  const lastPlayedAt = useHistoryStore((s) => s.lastPlayedAt);
  const sort = useTrackSortStore((s) => s.sorts[listId]) ?? OWN_ORDER;

  const browse = useMemo(
    () => (open ? BROWSE.map((def) => ({ def, groups: computeSmartGroups(def.key, tracks) })) : []),
    [open, tracks],
  );

  const list = useMemo((): { name: string; icon: IconType; songs: Track[] } => {
    const smart = SMART_LISTS.find((s) => `smart:${s.key}` === listId);
    if (smart) {
      const songs = open ? computeSmartTracks(smart.key, tracks, { recentIds, playCounts }) : [];
      return { name: smart.label, icon: SMART_ICONS[smart.key], songs };
    }
    const playlist = playlists.find((p) => `playlist:${p.id}` === listId);
    if (playlist) {
      const songs = open ? tracksOfPlaylist(playlist, tracks, { playCounts, lastPlayedAt }) : [];
      return { name: playlist.name, icon: ListMusic, songs };
    }
    for (const { def, groups } of browse) {
      const group = groups.find((g) => `${def.key}:${g.name}` === listId);
      if (!group) continue;
      // The artist page's own order; the other groups keep the library's.
      const songs =
        def.key === "artist"
          ? [...group.tracks].sort((a, b) => a.album.localeCompare(b.album) || a.title.localeCompare(b.title))
          : group.tracks;
      return { name: group.name, icon: SMART_ICONS[def.key], songs };
    }
    return { name: "Library", icon: Library, songs: tracks };
  }, [open, listId, tracks, playlists, browse, recentIds, playCounts, lastPlayedAt]);
  const songs = useMemo(() => sortTracks(list.songs, sort), [list, sort]);

  const row = (id: string, label: string) => ({
    label,
    icon: id === listId ? <Check /> : undefined,
    onSelect: () => setListId(id),
  });
  const iconOf = (Icon: IconType) => <Icon />;
  const items: MenuEntry[] = [
    { ...row(LIBRARY_SORT_ID, "Library"), icon: <Library /> },
    "divider",
    ...SMART_LISTS.map((s) => ({ ...row(`smart:${s.key}`, s.label), icon: iconOf(SMART_ICONS[s.key]) })),
    "divider",
    ...browse.map(({ def, groups }) => ({
      label: def.label,
      icon: iconOf(SMART_ICONS[def.key]),
      submenu: groups.map((g) => row(`${def.key}:${g.name}`, g.name)),
      emptyText: def.emptyMessage,
    })),
    "divider",
    {
      label: "Your playlists",
      icon: <ListMusic />,
      submenu: playlists.map((p) => row(`playlist:${p.id}`, p.name)),
      emptyText: "No playlists yet",
    },
  ];

  return { items, songs, name: list.name, icon: list.icon };
}

/**
 * "Export (CSV)", opened from Settings (Windows) or the account menu (web):
 * the songs of the list picked here, with the columns ticked here. Columns
 * keep a fixed order whatever order they were ticked in.
 */
export function ExportCsvDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [listId, setListId] = useState(LIBRARY_SORT_ID);
  const [anchor, setAnchor] = useState<MenuAnchor | null>(null);
  const closeMenu = useCallback(() => setAnchor(null), []);
  const { items, songs, name, icon: ListIcon } = useExportList(open, listId, setListId);
  const [initial, setInitial] = useState<string[]>(loadFields);
  const [fields, setFields] = useState<string[]>(initial);
  useEffect(() => {
    if (!open) return;
    setListId(LIBRARY_SORT_ID);
    const saved = loadFields();
    setInitial(saved);
    setFields(saved);
  }, [open]);

  const changed = !sameSet(fields, initial);
  const chosen = useMemo(() => new Set(fields), [fields]);
  const toggle = (key: string) => setFields((f) => (f.includes(key) ? f.filter((k) => k !== key) : [...f, key]));
  const setGroup = (keys: string[], on: boolean) =>
    setFields((f) => (on ? [...new Set([...f, ...keys])] : f.filter((k) => !keys.includes(k))));

  const exportNow = () => {
    if (fields.length === 0) return;
    try {
      localStorage.setItem(FIELDS_KEY, JSON.stringify(fields));
    } catch {
      // Storage blocked: the choice is not remembered, the export still runs.
    }
    const { playCounts, lastPlayedAt } = useHistoryStore.getState();
    const csv = tracksToCsv(songs, fields, { playCounts, lastPlayedAt });
    onClose();
    saveCsv(csvFileName(name), csv).catch((err: unknown) =>
      emitAppError(`Export failed: ${err instanceof Error ? err.message : String(err)}`),
    );
  };

  return (
    // Escape with the list menu open closes that menu only.
    <Dialog
      open={open}
      onClose={anchor ? closeMenu : onClose}
      title="Export (CSV)"
      widthClass="max-w-3xl"
      dismissible={!changed}
    >
      <div className="px-5 pb-2 overflow-y-auto">
        <div className="flex items-center gap-3">
          {/* data-mv-menu: a press here toggles the menu instead of closing it as an outside click.
              As wide as the menu, so the two line up. */}
          <button
            data-mv-menu
            aria-label={`Song list: ${name}`}
            aria-haspopup="menu"
            aria-expanded={anchor !== null}
            title={name}
            onClick={(e) => setAnchor(anchor ? null : anchorFromElement(e.currentTarget))}
            className="range-menu w-56 min-w-0 flex items-center gap-2 text-left"
          >
            <ListIcon className="w-4 h-4 shrink-0" />
            <span className="flex-1 truncate">{name}</span>
            <ChevronDown className="w-4 h-4 shrink-0" />
          </button>
          <Menu anchor={anchor} items={items} onClose={closeMenu} />
          <p className="shrink-0 text-small text-text-dim tabular-nums">
            {songs.length.toLocaleString()} {songs.length === 1 ? "song" : "songs"} · {fields.length}{" "}
            {fields.length === 1 ? "column" : "columns"}
          </p>
        </div>
        {EXPORT_FIELD_GROUPS.map((group) => {
          const items = EXPORT_FIELDS.filter((f) => f.group === group);
          const keys = items.map((f) => f.key);
          const all = keys.every((k) => chosen.has(k));
          return (
            <section key={group} className="mt-4">
              <div className="flex items-center gap-2 mb-2">
                <h3 className="flex-1 text-small font-semibold">{group}</h3>
                <button
                  onClick={() => setGroup(keys, !all)}
                  className="h-7 px-2.5 rounded-full text-caption font-semibold text-text-dim hover:text-text hover:bg-surface-hover transition-colors"
                >
                  {all ? "None" : "All"}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {items.map((f) => {
                  const on = chosen.has(f.key);
                  return (
                    <button
                      key={f.key}
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => toggle(f.key)}
                      className={`h-8 pl-2.5 pr-3.5 inline-flex items-center gap-1.5 rounded-full border text-small font-medium whitespace-nowrap transition-colors ${
                        on
                          ? "bg-accent-fill border-accent-fill text-on-accent"
                          : "border-border-strong text-text-dim hover:text-text hover:bg-surface-hover"
                      }`}
                    >
                      <Check className={`w-3.5 h-3.5 transition-opacity ${on ? "opacity-100" : "opacity-0"}`} strokeWidth={2.6} />
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      <div className="flex items-center gap-2 px-5 pt-4 pb-5 shrink-0">
        <Button variant="ghost" onClick={() => setFields([...DEFAULT_EXPORT_FIELDS])}>
          Default columns
        </Button>
        <span className="flex-1" />
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" onClick={exportNow} disabled={fields.length === 0 || songs.length === 0}>
          Export
        </Button>
      </div>
    </Dialog>
  );
}
