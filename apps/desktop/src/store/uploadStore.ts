import { create } from "zustand";
import { open } from "@tauri-apps/plugin-dialog";
import {
  applyBatchFields,
  describeAudioFormat,
  matchPastedSongs,
  parseUploadJson,
  AUDIO_EXTS,
  draftFromSource,
  normalizeTrackPatch,
  parseLrc,
  replacementProblem,
  replaceTrackAudio,
  uploadTrack,
  validateDraft,
  type PreparedCover,
  type TrackEditPatch,
  type UploadDeps,
  type UploadDraft,
  type UploadOutcome,
  type UploadSource,
  type UploadStage,
  type TrackRow as RemoteTrackRow,
} from "@musicvault/core";
import { supabase } from "../lib/supabase";
import {
  onVaultUploadProgress,
  vaultAdoptArt,
  vaultAdoptUpload,
  vaultForgetDeleted,
  vaultPrepareFiles,
  vaultPutFile,
  type PreparedCoverDto,
  type PreparedFileDto,
} from "../lib/ipc";
import { audioMime, vaultApi } from "../lib/vault";
import { coverFromDto } from "../lib/covers";
import { uploadCacheCopy } from "../lib/uploadCache";
import { nowIso, syncEnqueue } from "../lib/syncBus";
import {
  patchInput,
  SHARED_FIELDS,
  UPLOAD_FORM_FIELDS,
  valuesFromPatch,
  valuesFromRow,
  type FormValues,
} from "@shared/lib/trackForm";
import { useAuthStore } from "./authStore";
import { useDownloadStore } from "./downloadStore";
import { useLibraryStore } from "./libraryStore";
import { useSyncStore } from "./syncStore";
import type { Track } from "../types";

/**
 * Manual uploads to the vault (docs/drive-to-r2-migration.md §2.4). Nothing
 * is ever uploaded without the user confirming the form. Rust prepares each
 * file (hashes, tags, cover); core's uploadTrack runs the
 * resolve → cover → row → PUT → commit sequence.
 */

export interface DesktopSource extends UploadSource {
  path: string;
}

export type UploadStatus = "preparing" | "ready" | "invalid" | "queued" | "uploading" | "done" | "failed";

export interface UploadItem {
  id: string;
  path: string;
  status: UploadStatus;
  error?: string;
  source?: DesktopSource;
  /** Form values for this file (strings, as typed). */
  values: FormValues;
  /** undefined = keep the file's embedded cover; null = upload without a cover. */
  cover: PreparedCover | null;
  /** The online track this file matches (a re-upload keeps its history). */
  existing?: { id: string; title: string };
  /**
   * "Replace audio file": this file becomes the audio of a song already in the
   * vault, which keeps its id, details and history. `from`/`to` describe the formats.
   */
  replaces?: { id: string; title: string; oldHash: string; from: string; to?: string };
  /** The replacement went through. */
  replaced?: boolean;
  stage?: UploadStage;
  sent?: number;
  total?: number;
  outcome?: UploadOutcome;
}

interface UploadState {
  open: boolean;
  items: UploadItem[];
  /** Batch-wide values; a non-empty field overrides every file's own. */
  shared: FormValues;
  /** A cover for the whole batch (undefined = each file keeps its own). */
  sharedCover: PreparedCover | null | undefined;
  running: boolean;
  /** Songs the last run uploaded, for the empty screen it leaves behind. */
  lastUploaded: number;
  openWith: (paths?: string[]) => void;
  /** Opens the dialog with a file (picked now when not given) that will replace this song's audio. */
  replaceAudio: (track: Track, path?: string) => Promise<void>;
  pickFiles: () => Promise<void>;
  addPaths: (paths: string[]) => Promise<void>;
  setValue: (id: string, field: keyof FormValues, value: string) => void;
  /**
   * Fills rows from pasted JSON (core uploadJson.ts): into `rowId` alone, or
   * into every row a pasted song matches. Returns what happened, for the
   * dialog; throws when the paste can't be read.
   */
  pasteDetails: (text: string, rowId?: string) => string;
  setItemCover: (id: string, cover: PreparedCover | null) => void;
  setShared: (field: keyof FormValues, value: string) => void;
  setSharedCover: (cover: PreparedCover | null | undefined) => void;
  remove: (id: string) => void;
  clearFinished: () => void;
  close: () => void;
  start: () => Promise<void>;
}

const CONCURRENCY = 2;

function sourceFromDto(dto: PreparedFileDto): DesktopSource {
  const tags = { ...dto.tags } as TrackEditPatch;
  if (dto.lrc) {
    const lines = parseLrc(dto.lrc);
    if (lines.length > 0) tags.lyrics_synced = lines;
  }
  return {
    path: dto.path,
    fileName: dto.fileName,
    fileSize: dto.fileSize,
    contentHash: dto.contentHash,
    ext: dto.ext,
    technical: dto.technical,
    tags,
    embeddedCover: dto.cover ? coverFromDto(dto.cover) : null,
  };
}

/** The confirmed draft for an item: its values, the batch values and the chosen cover. */
/** Read-only lookup of online rows matching the picked files, by content hash. */
async function findExisting(sources: DesktopSource[]): Promise<Map<string, RemoteTrackRow>> {
  const found = new Map<string, RemoteTrackRow>();
  if (!supabase || sources.length === 0) return found;
  const hashes = sources.map((s) => s.contentHash);
  for (let i = 0; i < hashes.length; i += 25) {
    const { data } = await supabase.from("tracks").select("*").in("content_hash", hashes.slice(i, i + 25));
    for (const row of data ?? []) if (row.content_hash) found.set(row.content_hash, row);
  }
  return found;
}

/** Lyrics fields a paste can fill; they show in the row only once filled. */
const PASTED_LYRICS = ["lyrics_text", "lyrics_synced"] as const;

function draftFor(item: UploadItem, shared: FormValues, sharedCover: PreparedCover | null | undefined): UploadDraft {
  const source = item.source!;
  const base = draftFromSource(source);
  // Lyrics stay as the file had them; everything in the form comes from the form.
  const fields = normalizeTrackPatch({ ...patchInput(item.values, UPLOAD_FORM_FIELDS) });
  // (A song already online keeps its online lyrics.)
  if (!item.existing && source.tags.lyrics_text) fields.lyrics_text = source.tags.lyrics_text;
  if (!item.existing && source.tags.lyrics_synced) fields.lyrics_synced = source.tags.lyrics_synced;
  // Lyrics pasted with the song's details replace the file's own (and a known song's online ones).
  const pasted = PASTED_LYRICS.filter((f) => (item.values[f] ?? "").trim() !== "");
  if (pasted.length > 0) Object.assign(fields, normalizeTrackPatch(patchInput(item.values, pasted)));
  const sharedFields = SHARED_FIELDS.filter((f) => (shared[f] ?? "").trim() !== "");
  const sharedPatch = normalizeTrackPatch(patchInput(shared, sharedFields));
  const [draft] = applyBatchFields([{ ...base, fields, cover: item.cover }], sharedPatch, sharedCover);
  return draft;
}

function deps(userId: string, item: UploadItem): UploadDeps {
  const vault = vaultApi()!;
  const client = supabase!;
  return {
    userId,
    vault,
    async getTrack(id) {
      const { data, error } = await client.from("tracks").select("*").eq("id", id).maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
    async insertTrack(row) {
      const { data, error } = await client.from("tracks").insert(row).select("id").single();
      if (error) throw new Error(error.message);
      return data.id;
    },
    async updateTechnical(trackId, props) {
      const { error } = await client.from("tracks").update(props).eq("id", trackId);
      if (error) throw new Error(error.message);
    },
    async applyEdit(trackId, patch) {
      syncEnqueue({ kind: "track.edit", track: { remoteId: trackId }, patch, editedAt: nowIso() });
    },
    putAudio: (url, draft) =>
      vaultPutFile(url, (draft.source as DesktopSource).path, item.id, audioMime(draft.source.ext), draft.source.contentHash),
    putCover: (url, cover, variant) => {
      const dto = cover.handle as PreparedCoverDto;
      return vaultPutFile(url, variant === "full" ? dto.fullPath : dto.thumbPath, `${item.id}:cover`, "image/jpeg");
    },
    onStage: (stage) => patchItem(item.id, { stage }),
  };
}

function patchItem(id: string, patch: Partial<UploadItem>) {
  useUploadStore.setState((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
}

let progressAttached = false;
function attachProgress() {
  if (progressAttached) return;
  progressAttached = true;
  void onVaultUploadProgress(({ uploadId, sent, total }) => {
    if (!uploadId.includes(":")) patchItem(uploadId, { sent, total });
  });
}

/** Swaps a song's audio for the item's file; the song keeps its id and history. */
async function runReplace(item: UploadItem) {
  const source = item.source!;
  const target = item.replaces!;
  patchItem(item.id, { status: "uploading", error: undefined, sent: 0, total: source.fileSize });
  try {
    await replaceTrackAudio(
      {
        vault: vaultApi()!,
        putAudio: (url) => vaultPutFile(url, source.path, item.id, audioMime(source.ext), source.contentHash),
        onStage: (stage) => patchItem(item.id, { stage }),
      },
      target.id,
      source,
    );
    patchItem(item.id, { status: "done", replaced: true, stage: "done" });
    // This PC's copy of the old file is stale; the new file is kept instead.
    await vaultForgetDeleted([target.oldHash]).catch((err) => console.warn("[replace] couldn't drop the old copy:", err));
    const pin = useDownloadStore.getState().autoDownload;
    await vaultAdoptUpload(source.path, source.contentHash, source.ext, pin).catch((err) =>
      console.warn("[replace] couldn't keep a local copy:", err),
    );
    await useDownloadStore.getState().refreshDownloads();
  } catch (err) {
    patchItem(item.id, { status: "failed", error: err instanceof Error ? err.message : String(err) });
  }
}

async function runOne(item: UploadItem, userId: string) {
  if (item.replaces) return runReplace(item);
  const { shared, sharedCover } = useUploadStore.getState();
  patchItem(item.id, { status: "uploading", error: undefined, sent: 0, total: item.source?.fileSize });
  try {
    const draft = draftFor(item, shared, sharedCover);
    const outcome = await uploadTrack(deps(userId, item), draft);
    patchItem(item.id, { status: "done", outcome, stage: "done" });
    // Keep this PC's copy, so the first play doesn't download it back. With
    // auto-download on it goes straight to downloads, as a played song does.
    const copy = uploadCacheCopy(outcome, item.source!);
    if (copy) {
      const pin = useDownloadStore.getState().autoDownload;
      await vaultAdoptUpload(copy.path, copy.contentHash, copy.ext, pin)
        .then(async (kept) => {
          if (kept) await useDownloadStore.getState().refreshDownloads();
        })
        .catch((err) => console.warn("[upload] couldn't keep a local copy:", err));
    }
    // Show the cover right away instead of downloading it back.
    if (draft.cover && outcome.status !== "already-in-vault") {
      const dto = draft.cover.handle as PreparedCoverDto;
      const file = await vaultAdoptArt(dto.sha256, dto.fullPath, dto.thumbPath).catch(() => null);
      if (file) useLibraryStore.getState().adoptVaultArt(`users/${userId}/art/${dto.sha256}.jpg`, file);
    }
  } catch (err) {
    patchItem(item.id, { status: "failed", error: err instanceof Error ? err.message : String(err) });
  }
}

export const useUploadStore = create<UploadState>((set, get) => ({
  open: false,
  items: [],
  shared: {},
  sharedCover: undefined,
  running: false,
  lastUploaded: 0,

  openWith: (paths) => {
    set({ open: true });
    attachProgress();
    if (paths && paths.length > 0) void get().addPaths(paths);
  },

  replaceAudio: async (track, path) => {
    if (!track.remoteId || !track.storageKey || !track.contentHash) return;
    let file = path;
    if (!file) {
      const picked = await open({
        multiple: false,
        title: `Choose the new file for “${track.title}”`,
        filters: [{ name: "Audio", extensions: [...AUDIO_EXTS] }],
      });
      if (!picked || Array.isArray(picked)) return;
      file = picked;
    }
    get().openWith();
    const replaces = {
      id: track.remoteId,
      title: track.title,
      oldHash: track.contentHash,
      from: describeAudioFormat({ codec: track.codec, bit_depth: track.bitDepth, sample_rate: track.sampleRate }),
    };
    const id = crypto.randomUUID();
    const placeholder: UploadItem = { id, path: file, status: "preparing", values: {}, cover: null, replaces };
    set((s) => ({ items: [...s.items, placeholder], lastUploaded: 0 }));
    try {
      const [result] = await vaultPrepareFiles([file]);
      if (!result?.file) throw new Error(result?.error ?? "Couldn't read this file");
      const source = sourceFromDto(result.file);
      const problem =
        replacementProblem({ content_hash: track.contentHash, storage_key: track.storageKey, deleted_at: null }, source) ??
        (useLibraryStore.getState().tracks.some((t) => t.contentHash === source.contentHash)
          ? "This file is already another song in your vault."
          : null);
      patchItem(id, {
        source,
        status: problem ? "invalid" : "ready",
        error: problem ?? undefined,
        values: { title: track.title },
        replaces: { ...replaces, to: describeAudioFormat(source.technical, source.ext) },
      });
    } catch (err) {
      patchItem(id, { status: "invalid", error: err instanceof Error ? err.message : String(err) });
    }
  },

  pickFiles: async () => {
    const picked = await open({
      multiple: true,
      title: "Choose music to upload",
      filters: [{ name: "Audio", extensions: [...AUDIO_EXTS] }],
    });
    if (!picked) return;
    await get().addPaths(Array.isArray(picked) ? picked : [picked]);
  },

  addPaths: async (paths) => {
    const placeholders: UploadItem[] = paths.map((path) => ({
      id: crypto.randomUUID(),
      path,
      status: "preparing",
      values: {},
      cover: null,
    }));
    set((s) => ({ items: [...s.items, ...placeholders], lastUploaded: 0 }));
    const ids = new Set(placeholders.map((p) => p.id));
    try {
      const results = await vaultPrepareFiles(paths);
      const known = new Set(get().items.filter((i) => i.source).map((i) => i.source!.contentHash));
      const existing = await findExisting(
        results.flatMap((r) => (r.file ? [sourceFromDto(r.file)] : [])),
      ).catch(() => new Map<string, RemoteTrackRow>());
      const liveByHash = new Map(
        useLibraryStore.getState().tracks.flatMap((t) => (t.contentHash ? [[t.contentHash, t] as const] : [])),
      );
      const prepared: UploadItem[] = results.map((r) => {
        if (!r.file) return { id: crypto.randomUUID(), path: r.path, status: "invalid", error: r.error ?? "Couldn't read this file", values: {}, cover: null };
        const source = sourceFromDto(r.file);
        // A mirror copy's own hash is new (its tags were rewritten), so it is
        // matched by the song it was made from. A song since deleted from the
        // vault uploads as usual: the mirror doubles as a backup.
        const mirrored = r.file.mirrorOf ? liveByHash.get(r.file.mirrorOf) : undefined;
        if (mirrored) {
          return {
            id: crypto.randomUUID(),
            path: r.path,
            status: "invalid",
            error: `A library mirror copy of "${mirrored.title}", which is already in your vault`,
            values: {},
            cover: null,
          } satisfies UploadItem;
        }
        const dupe = known.has(source.contentHash);
        known.add(source.contentHash);
        const draft = draftFromSource(source);
        const row = existing.get(source.contentHash);
        if (row && row.storage_key && !row.deleted_at) {
          return {
            id: crypto.randomUUID(),
            path: r.path,
            status: "invalid",
            error: `Already in your vault as "${row.title}"`,
            values: {},
            cover: null,
          } satisfies UploadItem;
        }
        const item: UploadItem = {
          id: crypto.randomUUID(),
          path: r.path,
          status: dupe ? "invalid" : "ready",
          error: dupe ? "This exact file is already in the list" : undefined,
          source,
          // A known song starts from its online metadata, so only what you
          // change is edited; a new one starts from the file's tags.
          values: row ? valuesFromRow(row) : valuesFromPatch(draft.fields),
          cover: row?.artwork_key ? null : draft.cover,
          existing: row ? { id: row.id, title: row.title } : undefined,
        };
        const problems = dupe ? [] : validateDraft(draft);
        return problems.length > 0 ? { ...item, status: "invalid", error: problems.join("; ") } : item;
      });
      set((s) => ({ items: [...s.items.filter((i) => !ids.has(i.id)), ...prepared] }));
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      set((s) => ({ items: s.items.map((i) => (ids.has(i.id) ? { ...i, status: "invalid", error } : i)) }));
    }
  },

  pasteDetails: (text, rowId) => {
    const { songs, ignored } = parseUploadJson(text);
    const rows = get()
      .items.filter((i) => i.source && !i.replaces && (i.status === "ready" || i.status === "failed") && (!rowId || i.id === rowId))
      .map((i) => ({ id: i.id, title: i.values.title, fileName: i.path.split(/[\\/]/).pop() }));
    if (rows.length === 0) throw new Error("Add the files first, then paste their details.");
    // A row's own paste takes the song matching its title, else the first one.
    const { matches, unmatched } = rowId
      ? { matches: [{ rowId, song: matchPastedSongs(songs, rows).matches[0]?.song ?? songs[0] }], unmatched: [] }
      : matchPastedSongs(songs, rows);
    const byRow = new Map(matches.map((m) => [m.rowId, m.song]));
    set((s) => ({
      items: s.items.map((i) => (byRow.has(i.id) ? { ...i, values: { ...i.values, ...byRow.get(i.id) } } : i)),
    }));
    const parts = [`Filled ${matches.length} ${matches.length === 1 ? "song" : "songs"}.`];
    if (unmatched.length > 0) {
      parts.push(`No file matched ${unmatched.map((u) => `“${u.title ?? "untitled"}”`).join(", ")}; use that file's own paste button.`);
    }
    if (ignored.length > 0) parts.push(`Ignored: ${ignored.join(", ")}.`);
    return parts.join(" ");
  },

  setValue: (id, field, value) =>
    set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, values: { ...i.values, [field]: value } } : i)) })),

  setItemCover: (id, cover) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, cover } : i)) })),

  setShared: (field, value) => set((s) => ({ shared: { ...s.shared, [field]: value } })),

  setSharedCover: (sharedCover) => set({ sharedCover }),

  remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id || i.status === "uploading") })),

  clearFinished: () => set((s) => ({ items: s.items.filter((i) => i.status !== "done") })),

  close: () => {
    // Uploads keep running in the background; finished rows are tidied away.
    set((s) => ({ open: false, items: s.running ? s.items : s.items.filter((i) => i.status !== "done") }));
  },

  start: async () => {
    if (get().running) return;
    const session = useAuthStore.getState().session;
    if (!supabase || !session || !vaultApi()) {
      set({ items: get().items.map((i) => (i.status === "ready" ? { ...i, status: "failed", error: "Sign in to upload" } : i)) });
      return;
    }
    const queue = get().items.filter((i) => i.status === "ready" || i.status === "failed");
    if (queue.length === 0) return;
    set({ running: true, items: get().items.map((i) => (queue.includes(i) ? { ...i, status: "queued" } : i)) });
    let cursor = 0;
    const worker = async () => {
      while (cursor < queue.length) {
        const item = get().items.find((i) => i.id === queue[cursor].id);
        cursor++;
        if (item?.source) await runOne(item, session.user.id);
      }
    };
    try {
      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker));
    } finally {
      // Uploaded songs leave the list, and once nothing is left the batch
      // fields empty too, so the screen is ready for the next upload.
      // Failed songs stay, with what was typed, to be tried again.
      set((s) => {
        const items = s.items.filter((i) => i.status !== "done");
        return {
          running: false,
          items,
          lastUploaded: s.items.length - items.length,
          ...(items.length === 0 ? { shared: {}, sharedCover: undefined } : {}),
        };
      });
      // Pull the new rows (with their storage keys) into the library.
      void useSyncStore.getState().syncNow();
    }
  },
}));
