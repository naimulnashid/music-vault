import { useAuthStore } from "@app/store/authStore";
import { useLibraryStore } from "@app/store/libraryStore";

/**
 * An empty list means "still loading" until the account's first sync has
 * finished or failed. Signed out, there is nothing to wait for.
 */
export function isLibraryLoading(status: string, songs: number, settled: boolean): boolean {
  return songs === 0 && !settled && (status === "loading" || status === "signedIn");
}

/** True while an empty page must not say it is empty: the songs may still be on their way. */
export function useLibraryLoading(): boolean {
  const status = useAuthStore((s) => s.status);
  const songs = useLibraryStore((s) => s.tracks.length);
  const settled = useLibraryStore((s) => s.settled);
  return isLibraryLoading(status, songs, settled);
}
