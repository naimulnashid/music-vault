import { SortHeader } from './onyx/SortHeader';
import type { TrackSort } from './trackSort';

/**
 * The song list's column headers. The rows are windowed <div>s, so this is a
 * table of one header row laid out with the row's own widths (TrackList.tsx);
 * change them together. Title and artist share a column, so their headers do.
 */
export function TrackListHead({
  sort, onSort, numbered = false, draggable = false,
}: {
  sort: TrackSort;
  onSort: (next: TrackSort) => void;
  /** Album pages: a track number in place of the cover, and no album column. */
  numbered?: boolean;
  /** Playlists: room for the drag handle. */
  draggable?: boolean;
}) {
  return (
    <table className="table mv-list-head">
      <thead>
        <tr>
          {draggable && <td className="w-3" />}
          {numbered
            ? <SortHeader column="order" label="#" sort={sort} onSort={onSort} />
            : <td className="w-10" />}
          <SortHeader column="title" label="Title" sort={sort} onSort={onSort} />
          <SortHeader column="artist" label="Artist" sort={sort} fill onSort={onSort} />
          {!numbered && <SortHeader column="album" label="Album" sort={sort} onSort={onSort} />}
          <SortHeader column="length" label="Length" sort={sort} numeric onSort={onSort} />
          <td className="w-8" />
        </tr>
      </thead>
    </table>
  );
}
