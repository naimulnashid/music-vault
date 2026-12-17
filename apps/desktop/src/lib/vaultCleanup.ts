import { deletedVaultHashes, hashesById, replacedVaultHashes, type TrackRow } from "@musicvault/core";
import { vaultForgetDeleted } from "./ipc";

/** Each song's hash at the last load, to spot songs whose audio was replaced since. */
let lastHashes = new Map<string, string | null>();

/**
 * Drops cached/pinned copies of tracks deleted from the vault, and of a song's
 * old file once its audio was replaced (here or elsewhere). The shadow loads
 * before the first pull, so a swap made while this PC was off is seen too.
 */
export async function forgetDeletedTracks(rows: TrackRow[]): Promise<void> {
  const hashes = [...deletedVaultHashes(rows), ...replacedVaultHashes(lastHashes, rows)];
  lastHashes = hashesById(rows);
  if (hashes.length === 0) return;
  try {
    await vaultForgetDeleted(hashes);
  } catch (err) {
    console.error("[vault] dropping deleted downloads failed:", err);
  }
}
