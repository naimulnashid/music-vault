import { describe, expect, it } from "vitest";
import { sortTracks, type TrackSort } from "@musicvault/ui";

const track = (id: string, title: string, artist: string, album: string, duration: number) => ({ id, title, artist, album, duration });
const tracks = [
  track("a", "Track 10", "moth", "Dusk", 200),
  track("b", "Track 2", "Ada", "", 300),
  track("c", "Amber", "Zed", "Coral", 200),
];
const ids = (sort: TrackSort) => sortTracks(tracks, sort).map((t) => t.id).join("");

describe("sortTracks", () => {
  it("keeps the list's own order, or reverses it", () => {
    expect(ids({ key: "order", dir: "asc" })).toBe("abc");
    expect(ids({ key: "order", dir: "desc" })).toBe("cba");
  });
  it("sorts names as people read them", () => {
    expect(ids({ key: "title", dir: "asc" })).toBe("cba");
    expect(ids({ key: "artist", dir: "asc" })).toBe("bac");
  });
  it("puts a missing album last both ways", () => {
    expect(ids({ key: "album", dir: "asc" })).toBe("cab");
    expect(ids({ key: "album", dir: "desc" })).toBe("acb");
  });
  it("keeps equal lengths in their own order", () => {
    expect(ids({ key: "length", dir: "desc" })).toBe("bac");
    expect(ids({ key: "length", dir: "asc" })).toBe("acb");
  });
});
