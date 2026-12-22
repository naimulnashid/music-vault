import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import {
  DEFAULT_EXPORT_FIELDS,
  EXPORT_FIELDS,
  EXPORT_FIELD_GROUPS,
  SMART_PLAYLISTS,
  computeSmartTracks,
  csvFileName,
  exportFieldsFrom,
  tracksToCsv,
} from "@musicvault/core";
import { LIBRARY_SORT_ID, OWN_ORDER, RangeMenu, sortTracks, useTrackSortStore } from "@musicvault/ui";
import { useLibraryStore } from "@app/store/libraryStore";
import { useHistoryStore } from "../store/historyStore";
import { emitAppError } from "../lib/errorBus";
import { tracksOfPlaylist } from "../lib/smartEval";
import { saveCsv } from "@app/lib/saveCsv";
import { Dialog } from "./ui/Dialog";
import { Button } from "./ui/Button";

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

/**
 * The lists that can be exported: the library, the built-in smart playlists
 * and the user's playlists. A list's value is its page's sort id, so the file
 * comes out in the order that page shows.
 */
function useExportList(open: boolean, listId: string) {
  const tracks = useLibraryStore((s) => s.tracks);
  const playlists = useLibraryStore((s) => s.playlists);
  const recentIds = useHistoryStore((s) => s.recentIds);
  const playCounts = useHistoryStore((s) => s.playCounts);
  const lastPlayedAt = useHistoryStore((s) => s.lastPlayedAt);
  const sort = useTrackSortStore((s) => s.sorts[listId]) ?? OWN_ORDER;

  const options = useMemo(
    () => [
      { value: LIBRARY_SORT_ID, label: "Library" },
      ...SMART_LISTS.map((s) => ({ value: `smart:${s.key}`, label: s.label })),
      ...playlists.map((p) => ({ value: `playlist:${p.id}`, label: p.name })),
    ],
    [playlists],
  );
  const songs = useMemo(() => {
    if (!open) return [];
    if (listId === LIBRARY_SORT_ID) return sortTracks(tracks, sort);
    const smart = SMART_LISTS.find((s) => `smart:${s.key}` === listId);
    if (smart) return sortTracks(computeSmartTracks(smart.key, tracks, { recentIds, playCounts }), sort);
    const playlist = playlists.find((p) => `playlist:${p.id}` === listId);
    return playlist ? sortTracks(tracksOfPlaylist(playlist, tracks, { playCounts, lastPlayedAt }), sort) : [];
  }, [open, listId, tracks, playlists, recentIds, playCounts, lastPlayedAt, sort]);

  return { options, songs, name: options.find((o) => o.value === listId)?.label ?? "" };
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
  const { options, songs, name } = useExportList(open, listId);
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
    <Dialog open={open} onClose={onClose} title="Export (CSV)" widthClass="max-w-3xl" dismissible={!changed}>
      <div className="px-5 pb-2 overflow-y-auto">
        <div className="flex items-center gap-3">
          <div className="min-w-0 [&>select]:max-w-full">
            <RangeMenu label="Song list" options={options} value={listId} onChange={setListId} />
          </div>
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
