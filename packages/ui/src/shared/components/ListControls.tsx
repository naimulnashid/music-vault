import type { ReactNode } from "react";
import { create } from "zustand";
import { LayoutGrid, List, ListRestart } from "lucide-react";
import { LIBRARY_SORT_ID, OWN_ORDER, RangeMenu, TRACK_COLUMNS, useTrackSortStore } from "@musicvault/ui";
import { Button } from "./ui/Button";

export type ViewMode = "list" | "covers";

// Shared, because the switch sits in a page's header and the songs below it.
const useViewModes = create<Record<string, ViewMode>>(() => ({}));

function savedMode(page: string): ViewMode {
  try {
    return localStorage.getItem(`mv.view.${page}`) === "covers" ? "covers" : "list";
  } catch {
    return "list";
  }
}

/** The list/cover choice per page, remembered on this device only. */
export function useViewMode(page: string): [ViewMode, (mode: ViewMode) => void] {
  const mode = useViewModes((s) => s[page]) ?? savedMode(page);
  const set = (next: ViewMode) => {
    useViewModes.setState({ [page]: next });
    try {
      localStorage.setItem(`mv.view.${page}`, next);
    } catch {
      // Storage blocked: the choice lasts until the page closes.
    }
  };
  return [mode, set];
}

function ViewToggle({ mode, onChange }: { mode: ViewMode; onChange: (mode: ViewMode) => void }) {
  const button = (value: ViewMode, title: string, icon: ReactNode) => (
    <button
      onClick={() => onChange(value)}
      title={title}
      aria-label={title}
      aria-pressed={mode === value}
      className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
        mode === value ? "bg-border-strong text-text" : "text-text-dim hover:text-text hover:bg-hover-fill"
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

/**
 * How a page's TrackCollection is shown: the list/cover switch, the covers'
 * sort menu (the list sorts by its column headers), and the way back to a
 * sorted list's own order. Goes in the page's header, beside Play and Shuffle,
 * so the songs start right under it; `page` and `sortId` are the collection's.
 */
export function ListControls({
  page,
  sortId,
  orderLabel = "Original order",
}: {
  page: string;
  sortId: string;
  /** What the list's own order is called. */
  orderLabel?: string;
}) {
  const [mode, setMode] = useViewMode(page);
  const sort = useTrackSortStore((s) => s.sorts[sortId]) ?? OWN_ORDER;
  const setSort = useTrackSortStore((s) => s.setSort);
  const ownOrder = sortId !== LIBRARY_SORT_ID;
  return (
    <div className="flex items-center gap-1 shrink-0">
      {mode === "covers" ? (
        <label className="flex items-center gap-2 mr-2">
          <span className="text-caption font-semibold text-text-dim">Sort by</span>
          <RangeMenu
            label="Sort songs by"
            options={ownOrder ? [{ value: "order", label: orderLabel }, ...TRACK_COLUMNS] : TRACK_COLUMNS}
            value={sort.key}
            onChange={(value) => {
              const column = TRACK_COLUMNS.find((c) => c.value === value);
              setSort(sortId, column ? { key: column.value, dir: column.start } : OWN_ORDER);
            }}
          />
        </label>
      ) : (
        ownOrder &&
        sort.key !== "order" && (
          <Button size="sm" variant="ghost" icon={<ListRestart className="w-4 h-4" />} onClick={() => setSort(sortId, OWN_ORDER)}>
            {orderLabel}
          </Button>
        )
      )}
      <ViewToggle mode={mode} onChange={setMode} />
    </div>
  );
}
