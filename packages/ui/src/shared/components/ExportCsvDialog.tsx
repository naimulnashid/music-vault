import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import {
  DEFAULT_EXPORT_FIELDS,
  EXPORT_FIELDS,
  EXPORT_FIELD_GROUPS,
  csvFileName,
  exportFieldsFrom,
  tracksToCsv,
} from "@musicvault/core";
import type { Track } from "@app/types";
import { useHistoryStore } from "../store/historyStore";
import { emitAppError } from "../lib/errorBus";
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

/**
 * "Export (CSV)": the songs of the list on screen, in its current order, with
 * the columns ticked here. Columns keep a fixed order whatever order they
 * were ticked in.
 */
export function ExportCsvDialog({
  open,
  onClose,
  tracks,
  listName,
}: {
  open: boolean;
  onClose: () => void;
  tracks: Track[];
  /** Names the file: "music-vault-<list>-<date>.csv". */
  listName: string;
}) {
  const [initial, setInitial] = useState<string[]>(loadFields);
  const [fields, setFields] = useState<string[]>(initial);
  useEffect(() => {
    if (!open) return;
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
    const csv = tracksToCsv(tracks, fields, { playCounts, lastPlayedAt });
    onClose();
    saveCsv(csvFileName(listName), csv).catch((err: unknown) =>
      emitAppError(`Export failed: ${err instanceof Error ? err.message : String(err)}`),
    );
  };

  return (
    <Dialog open={open} onClose={onClose} title="Export (CSV)" widthClass="max-w-3xl" dismissible={!changed}>
      <div className="px-5 pb-2 overflow-y-auto">
        <p className="text-small text-text-dim tabular-nums">
          {tracks.length.toLocaleString()} {tracks.length === 1 ? "song" : "songs"} · {fields.length}{" "}
          {fields.length === 1 ? "column" : "columns"}
        </p>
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
        <Button variant="primary" onClick={exportNow} disabled={fields.length === 0 || tracks.length === 0}>
          Export
        </Button>
      </div>
    </Dialog>
  );
}
