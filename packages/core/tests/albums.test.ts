import { describe, expect, it } from "vitest";
import { groupAlbums, sortAlbums, type AlbumSort } from "../src/albums";
import type { Track } from "../src/types";

const track = (id: string, album: string, artist: string, addedAt: number, year?: number): Track => ({
  id,
  fileName: `${id}.mp3`,
  fileSize: 1,
  title: id,
  artist,
  album,
  duration: 1,
  addedAt,
  year,
});

const albums = groupAlbums([
  track("1", "Dusk", "Zed", 10, 2020),
  track("2", "Dusk", "Zed", 90, 2020),
  track("3", "Amber", "Moth", 50),
  track("4", "Coral", "Ada", 40, 2024),
  track("5", "Basin", "Ada", 30, 2020),
  track("6", "Echo", "", 20, 2001),
]);
const order = (sort: AlbumSort) => sortAlbums(albums, sort).map((a) => a.album);

describe("sortAlbums", () => {
  it("sorts by album name", () => expect(order("album")).toEqual(["Amber", "Basin", "Coral", "Dusk", "Echo"]));
  it("sorts by artist, then album, with no artist last", () =>
    expect(order("artist")).toEqual(["Basin", "Coral", "Amber", "Dusk", "Echo"]));
  it("sorts by year, newest first, with no year last", () =>
    expect(order("year")).toEqual(["Coral", "Basin", "Dusk", "Echo", "Amber"]));
  it("sorts by the newest song in each album", () =>
    expect(order("added")).toEqual(["Dusk", "Amber", "Coral", "Basin", "Echo"]));
  it("leaves its input alone", () => {
    const before = albums.map((a) => a.key);
    sortAlbums(albums, "added");
    expect(albums.map((a) => a.key)).toEqual(before);
  });
});
