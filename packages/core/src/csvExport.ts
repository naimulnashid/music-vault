import type { Track } from "./types";

/**
 * Song lists as CSV, with the columns the user picks (web and desktop
 * "Export (CSV)" dialog). Columns come out in the order of EXPORT_FIELDS,
 * whatever order they were ticked in, so two exports with the same fields
 * line up.
 */

/** A track as both clients hold it: core metadata plus the audio properties they add. */
export type ExportTrack = Track & { codec?: string; bitDepth?: number; channels?: number };

/** What a column may need besides the track: this device's listening history. */
export interface ExportContext {
  playCounts?: Readonly<Record<string, number>>;
  lastPlayedAt?: Readonly<Record<string, number>>;
}

export type ExportFieldGroup = "Song" | "Details" | "Listening" | "File";

type Cell = string | number | undefined | null;

export interface ExportField {
  key: string;
  label: string;
  group: ExportFieldGroup;
  get: (track: ExportTrack, ctx: ExportContext) => Cell;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "0:03:45": spreadsheets read h:mm:ss as a duration, where "3:45" would be read as 03:45 o'clock. */
export function csvDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "";
  const s = Math.round(seconds);
  return `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** "2026-11-12 21:45" in local time, 24-hour. */
export function csvDateTime(ms: number | undefined): string {
  if (ms === undefined || !Number.isFinite(ms) || ms <= 0) return "";
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const positive = (n: number | undefined) => (n !== undefined && Number.isFinite(n) && n > 0 ? n : undefined);

export const EXPORT_FIELDS: readonly ExportField[] = [
  { key: "title", label: "Title", group: "Song", get: (t) => t.title },
  { key: "artist", label: "Artist", group: "Song", get: (t) => t.artist },
  { key: "featured_artists", label: "Featured artists", group: "Song", get: (t) => t.featuredArtists },
  { key: "album", label: "Album", group: "Song", get: (t) => t.album },
  { key: "album_artist", label: "Album artist", group: "Song", get: (t) => t.albumArtist },
  { key: "track_no", label: "Track number", group: "Song", get: (t) => positive(t.trackNo) },
  { key: "disc_no", label: "Disc number", group: "Song", get: (t) => positive(t.discNo) },
  { key: "composer", label: "Composer", group: "Song", get: (t) => t.composer },
  { key: "duration", label: "Length", group: "Song", get: (t) => csvDuration(t.duration) },

  { key: "genre", label: "Genre", group: "Details", get: (t) => t.genre },
  { key: "subgenre", label: "Subgenre", group: "Details", get: (t) => t.subgenre },
  { key: "secondary_genres", label: "Secondary genres", group: "Details", get: (t) => t.secondaryGenres },
  { key: "mood", label: "Mood", group: "Details", get: (t) => t.mood },
  { key: "vocals", label: "Vocals", group: "Details", get: (t) => t.vocals },
  { key: "language", label: "Language", group: "Details", get: (t) => t.language },
  { key: "country", label: "Country", group: "Details", get: (t) => t.country },
  { key: "release_date", label: "Release date", group: "Details", get: (t) => t.releaseDate },
  { key: "year", label: "Year", group: "Details", get: (t) => positive(t.year) },
  { key: "bpm", label: "BPM", group: "Details", get: (t) => positive(t.bpm) },
  { key: "rating", label: "Rating", group: "Details", get: (t) => positive(t.rating) },
  { key: "favorite", label: "Favourite", group: "Details", get: (t) => (t.favorite ? "Yes" : "") },
  { key: "lyrics", label: "Lyrics", group: "Details", get: (t) => t.lyricsText },

  { key: "plays", label: "Plays", group: "Listening", get: (t, c) => c.playCounts?.[t.id] ?? 0 },
  { key: "last_played", label: "Last played", group: "Listening", get: (t, c) => csvDateTime(c.lastPlayedAt?.[t.id]) },
  { key: "added", label: "Added", group: "Listening", get: (t) => csvDateTime(t.addedAt) },

  { key: "codec", label: "Format", group: "File", get: (t) => t.codec?.toUpperCase() },
  { key: "sample_rate", label: "Sample rate (Hz)", group: "File", get: (t) => positive(t.sampleRate) },
  { key: "bit_depth", label: "Bit depth", group: "File", get: (t) => positive(t.bitDepth) },
  { key: "channels", label: "Channels", group: "File", get: (t) => positive(t.channels) },
  { key: "file_size", label: "File size (bytes)", group: "File", get: (t) => positive(t.fileSize) },
  { key: "replaygain_track", label: "ReplayGain track (dB)", group: "File", get: (t) => t.replayGainTrack },
  { key: "replaygain_album", label: "ReplayGain album (dB)", group: "File", get: (t) => t.replayGainAlbum },
  { key: "file_name", label: "Original file name", group: "File", get: (t) => t.fileName },
  { key: "content_hash", label: "Content hash", group: "File", get: (t) => t.contentHash },
];

export const EXPORT_FIELD_GROUPS: readonly ExportFieldGroup[] = ["Song", "Details", "Listening", "File"];

export const DEFAULT_EXPORT_FIELDS: readonly string[] = ["title", "artist", "album", "genre", "year", "duration"];

const KNOWN = new Set(EXPORT_FIELDS.map((f) => f.key));

/** Saved keys cleaned up: unknown ones dropped, the default when nothing is left. */
export function exportFieldsFrom(saved: unknown): string[] {
  const keys = Array.isArray(saved) ? saved.filter((k): k is string => typeof k === "string" && KNOWN.has(k)) : [];
  return keys.length > 0 ? [...new Set(keys)] : [...DEFAULT_EXPORT_FIELDS];
}

/**
 * One CSV cell (RFC 4180). Text that a spreadsheet would run as a formula
 * (starting with = + - @ or a tab/CR) gets a leading apostrophe; numbers are
 * written as they are, so a negative ReplayGain stays a number.
 */
export function csvCell(value: Cell): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  let text = value;
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * The whole file: a UTF-8 byte-order mark (so Excel reads Bangla and other
 * non-Latin text correctly), a header row, then one row per track, CRLF line
 * ends.
 */
export function tracksToCsv(tracks: readonly ExportTrack[], fieldKeys: readonly string[], ctx: ExportContext = {}): string {
  const wanted = new Set(fieldKeys);
  const fields = EXPORT_FIELDS.filter((f) => wanted.has(f.key));
  const lines = [fields.map((f) => csvCell(f.label)).join(",")];
  for (const track of tracks) lines.push(fields.map((f) => csvCell(f.get(track, ctx))).join(","));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

/** "music-vault-bangla-bangladesh-2026-12-20.csv": the list's name, then today's date. */
export function csvFileName(listName: string, now: Date = new Date()): string {
  const slug = listName
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\\/:*?"<>|]+/g, " ")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return `music-vault-${slug || "songs"}-${date}.csv`;
}
