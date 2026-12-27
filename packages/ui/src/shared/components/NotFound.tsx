import { SearchX } from "lucide-react";
import { useUiStore } from "@app/store/uiStore";
import { useLibraryLoading } from "../lib/libraryLoading";
import { Button } from "./ui/Button";

/** Shown when a page's album/artist/playlist no longer exists (deleted, renamed). */
export function NotFound({ what }: { what: string }) {
  const showTracks = useUiStore((s) => s.showTracks);
  const loading = useLibraryLoading();
  if (loading) return null;
  return (
    <div className="h-full flex flex-col items-center justify-center text-center px-6 text-text-dim">
      <SearchX className="w-12 h-12 mb-4 text-text-faint" strokeWidth={1.5} />
      <p className="font-semibold text-text">{what} not found</p>
      <p className="text-small mt-1">It may have been renamed or removed.</p>
      <Button className="mt-5" onClick={showTracks}>
        Back to Library
      </Button>
    </div>
  );
}
