import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useModalFocus } from "@shared/components/ui/useModalFocus";
import { AlertCircle, CheckCircle2, ClipboardPaste, FilePlus2, Link2, Loader2, Replace, UploadCloud, X } from "lucide-react";
import { formatTime } from "@musicvault/core";
import { useUploadStore, type UploadItem } from "../store/uploadStore";
import { SHARED_FIELDS, UPLOAD_FORM_FIELDS } from "@shared/lib/trackForm";
import { AUDIO_EXTS } from "@musicvault/core";
import { CoverControl, FieldInput } from "./TrackFields";
import { PasteDetailsDialog } from "@shared/components/PasteDetailsDialog";
import { coverPreviewUrl } from "../lib/uploadPrepare";

/**
 * "Upload to your vault": pick or drop files, review/edit what each file's
 * tags say, optionally set album-wide fields and a cover once, then upload.
 * Nothing leaves the device until the user presses Upload.
 */

const STAGE_TEXT: Record<string, string> = {
  resolving: "Checking your library…",
  cover: "Uploading cover…",
  saving: "Saving details…",
  uploading: "Uploading…",
  committing: "Finishing…",
  done: "Done",
};

function percent(item: UploadItem): number | null {
  if (!item.total || item.sent === undefined) return null;
  return Math.min(100, Math.round((item.sent / item.total) * 100));
}

function StatusLine({ item }: { item: UploadItem }) {
  switch (item.status) {
    case "preparing":
      return (
        <span className="flex items-center gap-1 text-caption text-text-dim">
          <Loader2 className="w-3 h-3 animate-spin" /> Reading file…
        </span>
      );
    case "invalid":
    case "failed":
      return (
        <span className="flex items-center gap-1 text-caption text-danger">
          <AlertCircle className="w-3 h-3 shrink-0" /> {item.error}
        </span>
      );
    case "queued":
      return <span className="text-caption font-semibold text-text-dim">Waiting…</span>;
    case "uploading": {
      const pct = item.stage === "uploading" ? percent(item) : null;
      return (
        <span className="flex items-center gap-1 text-caption text-text-dim">
          <Loader2 className="w-3 h-3 animate-spin" /> {STAGE_TEXT[item.stage ?? "resolving"]}
          {pct !== null && ` ${pct}%`}
        </span>
      );
    }
    case "done":
      return (
        <span className="flex items-center gap-1 text-caption text-accent">
          <CheckCircle2 className="w-3 h-3" />
          {item.replaced
            ? "Audio replaced — history kept"
            : item.outcome?.status === "already-in-vault"
            ? "Already in your vault"
            : item.outcome?.status === "linked"
              ? "Uploaded — history kept"
              : "Uploaded"}
        </span>
      );
    default:
      if (item.replaces) {
        return (
          <span className="flex items-center gap-1 text-caption text-text-dim min-w-0">
            <Replace className="w-3 h-3 shrink-0" />
            <span className="truncate" title={`Replaces the audio of “${item.replaces.title}”. Its details, cover, plays and playlists stay, and the old file is deleted from your vault.`}>
              Replaces the audio of “{item.replaces.title}”: {item.replaces.from}
              {item.replaces.to ? ` → ${item.replaces.to}` : ""}
            </span>
          </span>
        );
      }
      return item.existing ? (
        <span className="flex items-center gap-1 text-caption text-text-dim">
          <Link2 className="w-3 h-3" /> Matches “{item.existing.title}” — its plays and playlists are kept
        </span>
      ) : null;
  }
}

function ItemRow({ item, sharedCoverUrl }: { item: UploadItem; sharedCoverUrl?: string | null }) {
  const setValue = useUploadStore((s) => s.setValue);
  const setItemCover = useUploadStore((s) => s.setItemCover);
  const remove = useUploadStore((s) => s.remove);
  const running = useUploadStore((s) => s.running);
  const [pasting, setPasting] = useState(false);
  const editable = item.status === "ready" || item.status === "failed";
  const coverUrl = sharedCoverUrl !== undefined ? sharedCoverUrl ?? undefined : coverPreviewUrl(item.cover);
  const fileName = item.name;

  return (
    <div className="rounded-control bg-surface-hover/40 border border-border p-3">
      <div className="flex gap-3">
        {item.source && !item.replaces ? (
          <CoverControl
            previewUrl={coverUrl}
            hasCover={false}
            size="w-16 h-16"
            disabled={!editable || sharedCoverUrl !== undefined}
            onPick={(c) => setItemCover(item.id, c)}
            onRemove={() => setItemCover(item.id, null)}
          />
        ) : (
          <div className="w-16 h-16 rounded-md bg-surface-hover shrink-0" />
        )}
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center gap-2 text-caption text-text-dim">
            <span className="truncate" title={item.name}>
              {fileName}
            </span>
            {item.source && <span className="shrink-0">· {formatTime(item.source.technical.duration)}</span>}
            <div className="flex-1" />
            {item.source && !item.replaces && editable && !running && (
              <button onClick={() => setPasting(true)} title="Paste this song's details as JSON" className="hover:text-text">
                <ClipboardPaste className="w-3.5 h-3.5" />
              </button>
            )}
            {!running && item.status !== "uploading" && (
              <button onClick={() => remove(item.id)} title="Remove from this upload" className="hover:text-text">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {item.replaces && <div className="text-small font-semibold truncate">{item.replaces.title}</div>}
          {item.source && !item.replaces && (
            <div className="grid grid-cols-2 gap-2">
              <FieldInput field="title" values={item.values} onChange={(f, v) => setValue(item.id, f, v)} />
              <FieldInput field="artist" values={item.values} onChange={(f, v) => setValue(item.id, f, v)} />
            </div>
          )}
          <StatusLine item={item} />
          {item.status === "uploading" && item.stage === "uploading" && (
            <div className="h-1 rounded bg-surface-hover overflow-hidden">
              <div className="h-full bg-accent-fill" style={{ width: `${percent(item) ?? 0}%` }} />
            </div>
          )}
        </div>
      </div>
      {item.source && !item.replaces && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-3">
          {UPLOAD_FORM_FIELDS.filter((f) => f !== "title" && f !== "artist").map((field) => (
            <FieldInput key={field} field={field} values={item.values} onChange={(f, v) => setValue(item.id, f, v)} />
          ))}
        </div>
      )}
      {/* Lyrics show once pasted: they replace the file's own, and can still be edited or cleared. */}
      {item.source && !item.replaces && (item.values.lyrics_text !== undefined || item.values.lyrics_synced !== undefined) && (
        <div className="grid sm:grid-cols-2 gap-2 mt-2">
          {(["lyrics_text", "lyrics_synced"] as const)
            .filter((f) => item.values[f] !== undefined)
            .map((field) => (
              <FieldInput key={field} field={field} values={item.values} onChange={(f, v) => setValue(item.id, f, v)} />
            ))}
        </div>
      )}
      <PasteDetailsDialog open={pasting} rowId={item.id} onClose={() => setPasting(false)} />
    </div>
  );
}

export function UploadDialog() {
  const isOpen = useUploadStore((s) => s.open);
  const items = useUploadStore((s) => s.items);
  const shared = useUploadStore((s) => s.shared);
  const sharedCover = useUploadStore((s) => s.sharedCover);
  const running = useUploadStore((s) => s.running);
  const lastUploaded = useUploadStore((s) => s.lastUploaded);
  const { addFiles, setShared, setSharedCover, close, start, clearFinished } = useUploadStore.getState();
  const [coverError, setCoverError] = useState<string | null>(null);
  const [pasting, setPasting] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useModalFocus(panel, isOpen, close);

  if (!isOpen) return null;

  const uploadable = items.filter((i) => i.status === "ready" || i.status === "failed");
  const withSource = items.filter((i) => i.source);
  const done = items.filter((i) => i.status === "done").length;
  const sharedCoverUrl = sharedCover === undefined ? undefined : sharedCover ? coverPreviewUrl(sharedCover) : null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim backdrop-blur-sm p-4 animate-fade-in" onClick={close}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-card bg-popover border border-border-strong shadow-[0_24px_80px_-16px_rgb(0_0_0/0.6)] animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
          <UploadCloud className="w-5 h-5 text-accent" />
          <h2 id={titleId} className="text-h2 font-bold flex-1">Upload to your vault</h2>
          <input
            ref={picker}
            type="file"
            multiple
            hidden
            accept={[...AUDIO_EXTS.map((e) => `.${e}`), ".lrc", "audio/*"].join(",")}
            onChange={(e) => {
              void addFiles([...(e.target.files ?? [])]);
              e.target.value = "";
            }}
          />
          {withSource.length > 0 && (
            <button
              onClick={() => setPasting(true)}
              disabled={running}
              title="Fill the songs' details from JSON"
              className="flex items-center gap-2 h-9 px-4 rounded-full text-small font-semibold bg-surface-hover hover:bg-border-strong transition-colors disabled:opacity-50"
            >
              <ClipboardPaste className="w-4 h-4" /> Paste details
            </button>
          )}
          <button
            onClick={() => picker.current?.click()}
            disabled={running}
            className="flex items-center gap-2 h-9 px-4 rounded-full text-small font-semibold bg-surface-hover hover:bg-border-strong transition-colors disabled:opacity-50"
          >
            <FilePlus2 className="w-4 h-4" /> Add files
          </button>
          <button aria-label={running ? "Hide (uploads continue)" : "Close"} onClick={close} title={running ? "Hide (uploads continue)" : "Close"} className="text-text-dim hover:text-text">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {items.length === 0 && (
            <div className="py-10 text-center text-small text-text-dim">
              <p className="mb-1">Drop music files or folders onto the page, or use “Add files”. Add a song's .lrc file too for synced lyrics.</p>
              <p>You'll review each song's details before anything uploads.</p>
            </div>
          )}

          {withSource.length > 1 && (
            <section className="rounded-control bg-accent-dim/40 border border-accent/30 p-4">
              <h3 className="text-small font-medium mb-1">For all {withSource.length} files</h3>
              <p className="text-caption text-text-dim mb-3">
                Anything you fill in here replaces each file's own value. Leave a field blank to keep them.
              </p>
              <div className="flex gap-4">
                <div className="flex flex-col items-center gap-1">
                  <CoverControl
                    previewUrl={sharedCoverUrl ?? undefined}
                    hasCover={false}
                    size="w-20 h-20"
                    disabled={running}
                    onPick={(c) => setSharedCover(c)}
                    onRemove={() => setSharedCover(null)}
                    removeLabel="Upload all without a cover"
                    onError={setCoverError}
                  />
                  {sharedCover !== undefined && (
                    <button onClick={() => setSharedCover(undefined)} className="text-caption text-text-dim hover:underline">
                      Use each file's cover
                    </button>
                  )}
                </div>
                <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {SHARED_FIELDS.map((field) => (
                    <FieldInput key={field} field={field} values={shared} onChange={setShared} placeholder="Keep each file's" />
                  ))}
                </div>
              </div>
              {coverError && <p className="text-caption text-danger mt-2">{coverError}</p>}
            </section>
          )}

          <PasteDetailsDialog open={pasting} onClose={() => setPasting(false)} />
          {items.map((item) => (
            <ItemRow key={item.id} item={item} sharedCoverUrl={sharedCoverUrl} />
          ))}
        </div>

        <div className="flex items-center gap-3 px-5 py-3 border-t border-border">
          <span className="text-caption text-text-dim flex-1">
            {running
              ? `Uploading… ${done} of ${done + uploadable.length + items.filter((i) => i.status === "uploading" || i.status === "queued").length} done`
              : done > 0
                ? `${done} uploaded`
                : items.length === 0 && lastUploaded > 0
                  ? `${lastUploaded} ${lastUploaded === 1 ? "song" : "songs"} uploaded`
                  : `${uploadable.length} ready`}
          </span>
          {done > 0 && !running && (
            <button onClick={clearFinished} className="h-10 px-4 rounded-full text-small font-semibold text-text-dim hover:text-text hover:bg-hover-fill transition-colors">
              Clear finished
            </button>
          )}
          <button
            onClick={() => void start()}
            disabled={running || uploadable.length === 0}
            className="flex items-center gap-2 h-10 px-5 rounded-full text-small font-semibold bg-accent-fill text-on-accent hover:shadow-[0_0_0_4px_var(--accent-glow)] active:scale-[0.97] transition-[box-shadow,transform] disabled:opacity-50"
          >
            <UploadCloud className="w-4 h-4" />
            {running ? "Uploading…" : `Upload ${uploadable.length || ""}`.trim()}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
