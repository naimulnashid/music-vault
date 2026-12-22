import { emptySmartRules, thumbKeyOf } from "@musicvault/core";
import type { Playlist, Track } from "../types";
import { addPlayEvent, allPlayEvents } from "./playEventLog";
import { audioPut, putArtwork } from "./db";
import { useLibraryStore } from "../store/libraryStore";
import { usePlayerStore } from "../store/playerStore";
import { useAuthStore } from "../store/authStore";
import { useDownloadStore } from "../store/downloadStore";
import { useStatsStore } from "../store/statsStore";
import { useArtistPhotoStore } from "@shared/store/artistPhotoStore";
import { DEMO_ALBUMS, DEMO_DEVICES, DEMO_PC, demoEvents, demoTracks, seeded } from "@shared/lib/demoLibrary";

/**
 * Screenshot demo: an invented library for the README's screenshots, so no
 * real song, cover or listening history is ever published.
 *
 * Only a build made with NEXT_PUBLIC_MV_DEMO=1 and no Supabase settings runs
 * it (`npm run demo:shots -w music-vault-web`); in every other build `DEMO` is
 * false and this module is dead code. Artists, albums and titles are made up,
 * covers are drawn from a fixed seed, and the play history is generated, so
 * every capture shows the same thing.
 */
export const DEMO = process.env.NEXT_PUBLIC_MV_DEMO === "1";

/**
 * Made-up synced lyrics for the song the demo plays, so the Lyrics tab has
 * something to follow. Timed from 1:12 because the demo resumes that song at
 * 1:14 (loadDemo's restoreQueue), so the lines scroll as soon as it plays.
 */
const DEMO_LYRICS: Record<string, string> = {
  "demo-1-0": [
    "[01:12.00]Morning comes in on the tide",
    "[01:15.50]Salt on the window, light on the floor",
    "[01:19.00]Every hour folds into the next",
    "[01:22.50]I keep the quiet ones for later",
    "[01:26.00]Saltwater hours, slow and wide",
    "[01:29.50]Carry me back to the shore",
    "[01:33.00]Nothing to chase and nowhere to be",
    "[01:36.50]Saltwater hours, you and me",
  ].join("\n"),
};

/** An abstract square cover: a gradient with soft shapes and rings. */
async function drawCover(colors: [string, string], seed: number): Promise<Blob> {
  const rand = seeded(seed);
  const size = 512;
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(1, colors[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.globalAlpha = 0.08 + rand() * 0.18;
    ctx.fillStyle = rand() > 0.5 ? "#ffffff" : "#000000";
    ctx.arc(rand() * size, rand() * size, 40 + rand() * 180, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;
  const cx = size * (0.3 + rand() * 0.4);
  const cy = size * (0.3 + rand() * 0.4);
  for (let r = 30; r < 260; r += 28 + rand() * 20) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return canvas.convertToBlob({ type: "image/jpeg", quality: 0.9 });
}

/** Silent 8 kHz mono WAV, so a loaded song resolves locally instead of erroring. */
function silentWav(seconds: number): Blob {
  const rate = 8000;
  const samples = Math.round(rate * seconds);
  const buf = new ArrayBuffer(44 + samples);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + samples, true);
  str(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  str(36, "data");
  v.setUint32(40, samples, true);
  new Uint8Array(buf, 44).fill(128);
  return new Blob([buf], { type: "audio/wav" });
}

async function writeAudio(track: Track, seconds: number, tier: "pin" | "cache"): Promise<void> {
  const root = await navigator.storage.getDirectory();
  const dir = await root.getDirectoryHandle("audio", { create: true });
  const file = await dir.getFileHandle(track.id, { create: true });
  const w = await file.createWritable();
  await w.write(silentWav(seconds));
  await w.close();
  const now = Date.now();
  await audioPut({ trackId: track.id, fileName: track.id, tier, size: track.fileSize, addedAt: now, lastPlayedAt: now });
}

/** A vault cover key of the real shape; no such account or file exists. */
const coverKey = (n: number) => `users/00000000-0000-0000-0000-000000000000/art/${n.toString(16).padStart(64, "0")}.jpg`;

export async function loadDemo(): Promise<void> {
  const now = Date.now();
  const albumIndex = new Map(DEMO_ALBUMS.map((a, i) => [a.album, i]));
  const tracks: Track[] = demoTracks(now).map((t) => ({
    ...t,
    storageKey: undefined,
    // One per album: playlist covers are made of songs with different ones.
    artworkKey: coverKey(albumIndex.get(t.album)! + 1),
    lyricsText: DEMO_LYRICS[t.id],
  }));

  const byId = new Map(tracks.map((t) => [t.id, t]));
  const pick = (ids: string[]) => ids.filter((id) => byId.has(id));
  const playlists: Playlist[] = [
    { id: "demo-pl-1", name: "Road Trip", createdAt: now - 40 * 86_400_000, trackIds: pick(["demo-0-1", "demo-6-1", "demo-3-0", "demo-1-3", "demo-7-3", "demo-4-1", "demo-6-4"]) },
    { id: "demo-pl-2", name: "Late Night Focus", createdAt: now - 20 * 86_400_000, trackIds: pick(["demo-5-0", "demo-1-2", "demo-5-2", "demo-2-2", "demo-5-3", "demo-7-0"]) },
    {
      id: "demo-pl-3",
      name: "Bangla",
      createdAt: now - 10 * 86_400_000,
      trackIds: [],
      isSmart: true,
      smartRules: { ...emptySmartRules(), root: { combinator: "and", rules: [{ field: "language", op: "is", value: "Bangla" }] } },
    },
  ];

  // Covers: one per album, cached the way fetched vault covers are.
  for (const [ai, a] of DEMO_ALBUMS.entries()) {
    const blob = await drawCover(a.colors, 1000 + ai * 37);
    for (const t of tracks.filter((x) => x.album === a.album)) await putArtwork(t.id, blob);
    await putArtwork(`vault:${coverKey(ai + 1)}`, blob);
    await putArtwork(`vault:${thumbKeyOf(coverKey(ai + 1))}`, blob);
  }

  // One artist with a photo of their own, cached the way a fetched vault cover is.
  const photoKey = `users/00000000-0000-0000-0000-000000000000/art/${"d".repeat(64)}.jpg`;
  const photo = await drawCover(["#fde68a", "#0e7490"], 4242);
  await putArtwork(`vault:${photoKey}`, photo);
  await putArtwork(`vault:${thumbKeyOf(photoKey)}`, photo);
  useArtistPhotoStore.setState({ photos: { "Mira Sol": photoKey } });

  // A few downloads, so ticks and the Downloads page have something to show.
  const pinned = ["demo-0-0", "demo-0-1", "demo-1-0", "demo-1-3", "demo-3-0", "demo-5-0", "demo-6-1"];
  for (const id of pinned) await writeAudio(byId.get(id)!, 1, "pin");
  const current = byId.get("demo-1-0")!;
  await writeAudio(current, current.duration, "pin");

  if ((await allPlayEvents()).length === 0) await Promise.all(demoEvents(tracks, now).map((e) => addPlayEvent(e)));

  useLibraryStore.getState().setLibrary(tracks, playlists);
  await useDownloadStore.getState().refreshDownloads();
  // A stand-in account, so the avatar shows an initial instead of "not configured".
  useAuthStore.setState({
    status: "signedIn",
    session: { user: { id: "demo", email: "you@example.com" } } as never,
    deviceId: DEMO_PC,
  });
  useStatsStore.setState({ devices: DEMO_DEVICES });
  const queue = [current, ...tracks.filter((t) => t.album === current.album && t.id !== current.id), byId.get("demo-6-0")!];
  usePlayerStore.getState().restoreQueue(queue, 0, 74);
}
