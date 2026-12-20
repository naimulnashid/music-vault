import { describe, expect, it } from "vitest";
import {
  DEFAULT_EXPORT_FIELDS,
  EXPORT_FIELDS,
  csvCell,
  csvDuration,
  csvFileName,
  exportFieldsFrom,
  tracksToCsv,
  type ExportTrack,
} from "../src/csvExport";

const track = (over: Partial<ExportTrack> = {}): ExportTrack => ({
  id: "t1",
  fileName: "song.flac",
  fileSize: 1234,
  title: "Song",
  artist: "Artist",
  album: "Album",
  duration: 225,
  addedAt: new Date(2026, 10, 12, 21, 45).getTime(),
  ...over,
});

describe("csvCell", () => {
  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("line 1\nline 2")).toBe('"line 1\nline 2"');
    expect(csvCell("plain")).toBe("plain");
  });

  it("defuses text a spreadsheet would run as a formula, but keeps numbers", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("-dash")).toBe("'-dash");
    expect(csvCell("@me")).toBe("'@me");
    expect(csvCell(-7.2)).toBe("-7.2");
  });

  it("writes nothing for missing values", () => {
    expect(csvCell(undefined)).toBe("");
    expect(csvCell(null)).toBe("");
    expect(csvCell(NaN)).toBe("");
  });
});

describe("csvDuration", () => {
  it("writes h:mm:ss so spreadsheets read a duration", () => {
    expect(csvDuration(225)).toBe("0:03:45");
    expect(csvDuration(3725.4)).toBe("1:02:05");
    expect(csvDuration(-1)).toBe("");
  });
});

describe("tracksToCsv", () => {
  it("starts with a BOM, uses CRLF, and keeps the canonical column order", () => {
    const csv = tracksToCsv([track()], ["artist", "title"]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toBe("\uFEFFTitle,Artist\r\nSong,Artist\r\n");
  });

  it("keeps non-Latin text as it is", () => {
    const csv = tracksToCsv([track({ title: "আমার সোনার বাংলা" })], ["title"]);
    expect(csv).toContain("আমার সোনার বাংলা");
  });

  it("reads plays and last played from the context, zero plays when unplayed", () => {
    const last = new Date(2026, 11, 1, 8, 5).getTime();
    const ctx = { playCounts: { t1: 4 }, lastPlayedAt: { t1: last } };
    const csv = tracksToCsv([track(), track({ id: "t2" })], ["plays", "last_played"], ctx);
    expect(csv.split("\r\n").slice(1, 3)).toEqual(["4,2026-12-01 08:05", "0,"]);
  });

  it("leaves zero ratings, years and track numbers blank", () => {
    const csv = tracksToCsv([track({ rating: 0, year: 0, trackNo: 0, favorite: false })], ["rating", "year", "track_no", "favorite"]);
    expect(csv.split("\r\n")[1]).toBe(",,,");
  });

  it("has a header-only file for an empty list", () => {
    expect(tracksToCsv([], ["title"])).toBe("\uFEFFTitle\r\n");
  });
});

describe("exportFieldsFrom", () => {
  it("drops unknown keys and duplicates", () => {
    expect(exportFieldsFrom(["title", "nope", "title", "plays"])).toEqual(["title", "plays"]);
  });

  it("falls back to the default when nothing usable was saved", () => {
    expect(exportFieldsFrom(null)).toEqual([...DEFAULT_EXPORT_FIELDS]);
    expect(exportFieldsFrom(["nope"])).toEqual([...DEFAULT_EXPORT_FIELDS]);
  });

  it("has unique field keys", () => {
    expect(new Set(EXPORT_FIELDS.map((f) => f.key)).size).toBe(EXPORT_FIELDS.length);
  });
});

describe("csvFileName", () => {
  const day = new Date(2026, 11, 20);
  it("slugs the list name and adds the date", () => {
    expect(csvFileName("Bangla (Bangladesh)", day)).toBe("music-vault-bangla-bangladesh-2026-12-20.csv");
    expect(csvFileName("R&B/Soul", day)).toBe("music-vault-r-b-soul-2026-12-20.csv");
  });

  it("keeps Bangla letters and falls back to 'songs'", () => {
    expect(csvFileName("বাংলা গান", day)).toBe("music-vault-বাংলা-গান-2026-12-20.csv");
    expect(csvFileName("???", day)).toBe("music-vault-songs-2026-12-20.csv");
  });
});
