import { useMemo } from "react";
import { Library, UploadCloud } from "lucide-react";
import { formatDurationLong } from "@musicvault/core";
import { useLibraryStore } from "@app/store/libraryStore";
import { useUploadStore } from "@app/store/uploadStore";
import { useAuthStore } from "@app/store/authStore";
import { useLibraryLoading } from "../lib/libraryLoading";
import { ListControls } from "./ListControls";
import { TrackCollection } from "./TrackCollection";
import { PlayShuffleButtons, ViewHeader } from "./ViewHeader";
import { Button } from "./ui/Button";
import { LIBRARY_SORT_ID } from "@musicvault/ui";

export function LibraryView() {
  const tracks = useLibraryStore((s) => s.tracks);
  const signedIn = useAuthStore((s) => s.status === "signedIn");
  const openUpload = useUploadStore((s) => s.openWith);
  const loading = useLibraryLoading();

  const total = useMemo(() => tracks.reduce((sum, t) => sum + t.duration, 0), [tracks]);

  return (
    <div className="h-full overflow-y-auto">
      <ViewHeader
        title="Library"
        subtitle={tracks.length > 0 ? `${tracks.length} ${tracks.length === 1 ? "song" : "songs"} • ${formatDurationLong(total)}` : undefined}
      >
        {tracks.length > 0 && (
          <div className="flex items-center gap-2">
            <div className="mr-2">
              <ListControls page="library" sortId={LIBRARY_SORT_ID} />
            </div>
            <PlayShuffleButtons tracks={tracks} sortId={LIBRARY_SORT_ID} />
          </div>
        )}
      </ViewHeader>
      {loading ? null : tracks.length === 0 ? (
        <EmptyLibrary signedIn={signedIn} onUpload={() => openUpload()} />
      ) : (
        <TrackCollection page="library" tracks={tracks} sortId={LIBRARY_SORT_ID} />
      )}
    </div>
  );
}

function EmptyLibrary({ signedIn, onUpload }: { signedIn: boolean; onUpload: () => void }) {
  return (
    <div className="flex flex-col items-center text-center px-6 py-20">
      <div className="w-20 h-20 rounded-card bg-accent-dim text-accent flex items-center justify-center mb-5">
        <Library className="w-9 h-9" />
      </div>
      <h2 className="text-h2 font-bold">Your library is empty</h2>
      <p className="text-small text-text-dim mt-2 max-w-sm">
        {signedIn
          ? "Upload songs to your vault — or drop music files anywhere on this window."
          : "Sign in (top right) to see the music in your vault."}
      </p>
      {signedIn && (
        <Button variant="primary" size="lg" className="mt-6" onClick={onUpload} icon={<UploadCloud className="w-4 h-4" />}>
          Upload music
        </Button>
      )}
    </div>
  );
}
