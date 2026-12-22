import { useMemo } from 'react';
import { create } from 'zustand';
import { sortRows, type Sort, type SortDir } from './onyx/tableRules';

/**
 * How a song list is sorted, shared by both apps. "order" is the list's own
 * order: a playlist's, an album's, most recent first. Each page has a sort id;
 * its Play button and its list read the same entry, so Play follows what the
 * headers show. Kept until the app closes, so a playlist always reopens in
 * its own order.
 */
export type TrackSortKey = 'order' | 'title' | 'artist' | 'album' | 'length';
export type TrackSort = Sort<TrackSortKey>;

interface SortableTrack {
  title: string;
  artist: string;
  album: string;
  duration: number;
}

export const OWN_ORDER: TrackSort = { key: 'order', dir: 'asc' };
export const LIBRARY_SORT_ID = 'library';

/** The columns, in header order. Length starts longest first. */
export const TRACK_COLUMNS: { value: Exclude<TrackSortKey, 'order'>; label: string; start: SortDir }[] = [
  { value: 'title', label: 'Title', start: 'asc' },
  { value: 'artist', label: 'Artist', start: 'asc' },
  { value: 'album', label: 'Album', start: 'asc' },
  { value: 'length', label: 'Length', start: 'desc' },
];

export function sortTracks<T extends SortableTrack>(tracks: T[], sort: TrackSort): T[] {
  switch (sort.key) {
    case 'order':
      return sort.dir === 'asc' ? tracks : [...tracks].reverse();
    case 'length':
      return sortRows(tracks, (t) => t.duration, sort.dir);
    default: {
      const key = sort.key;
      return sortRows(tracks, (t) => t[key], sort.dir);
    }
  }
}

interface TrackSortState {
  sorts: Record<string, TrackSort>;
  setSort: (id: string, sort: TrackSort) => void;
}

export const useTrackSortStore = create<TrackSortState>((set) => ({
  // The library has no order of its own, so it opens by artist.
  sorts: { [LIBRARY_SORT_ID]: { key: 'artist', dir: 'asc' } },
  setSort: (id, sort) => set((state) => ({ sorts: { ...state.sorts, [id]: sort } })),
}));

/** A page's sort, how to change it, and its songs in that order. */
export function useSortedTracks<T extends SortableTrack>(tracks: T[], id: string) {
  const sort = useTrackSortStore((s) => s.sorts[id]) ?? OWN_ORDER;
  const setSort = useTrackSortStore((s) => s.setSort);
  const sorted = useMemo(() => sortTracks(tracks, sort), [tracks, sort]);
  return { sort, sorted, setSort: (next: TrackSort) => setSort(id, next) };
}
