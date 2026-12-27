import { useMemo, useState } from "react";
import { Disc3 } from "lucide-react";
import { useLibraryStore } from "@app/store/libraryStore";
import { ALBUM_SORTS, groupAlbums, sortAlbums, type AlbumSort } from "@musicvault/core";
import { RangeMenu } from "@musicvault/ui";
import { useLibraryLoading } from "../lib/libraryLoading";
import { ViewHeader } from "./ViewHeader";
import { AlbumCard, CardGrid } from "./AlbumCard";

const SORT_KEY = "mv.albumSort";

function loadSort(): AlbumSort {
  try {
    const saved = localStorage.getItem(SORT_KEY);
    return ALBUM_SORTS.find((s) => s.value === saved)?.value ?? "album";
  } catch {
    return "album";
  }
}

export function AlbumGrid() {
  const tracks = useLibraryStore((s) => s.tracks);
  const loading = useLibraryLoading();
  const [sort, setSort] = useState(loadSort);
  const albums = useMemo(() => sortAlbums(groupAlbums(tracks), sort), [tracks, sort]);

  const pickSort = (value: string) => {
    setSort(value as AlbumSort);
    try {
      localStorage.setItem(SORT_KEY, value);
    } catch {
      // storage unavailable: the choice just doesn't persist
    }
  };

  return (
    <div className="h-full overflow-y-auto">
      <ViewHeader title="Albums" subtitle={albums.length > 0 ? `${albums.length} ${albums.length === 1 ? "album" : "albums"}` : undefined}>
        {albums.length > 1 && (
          <label className="flex items-center gap-2">
            <span className="text-caption font-semibold text-text-faint">Sort by</span>
            <RangeMenu label="Sort albums by" options={ALBUM_SORTS} value={sort} onChange={pickSort} />
          </label>
        )}
      </ViewHeader>
      <div className="px-6 md:px-8 pb-10">
        {loading ? null : albums.length === 0 ? (
          <div className="flex flex-col items-center text-center py-20 text-text-dim">
            <Disc3 className="w-12 h-12 mb-4 text-text-faint" strokeWidth={1.5} />
            <p className="font-semibold text-text">No albums yet</p>
            <p className="text-small mt-1">Albums appear here as you upload music.</p>
          </div>
        ) : (
          <CardGrid>
            {albums.map((a, i) => (
              <AlbumCard key={a.key} album={a} index={i} />
            ))}
          </CardGrid>
        )}
      </div>
    </div>
  );
}
