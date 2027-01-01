import type { StatsEvent, Track } from "@musicvault/core";

/**
 * The invented library: made-up artists, albums and titles, with a listening
 * history generated from fixed seeds, so it is the same on every run and
 * nobody's. The web app's demo build shows it (apps/web/src/lib/demo.ts) and
 * the landing page draws its live charts from it (apps/site).
 * The covers are in demo-covers/, drawn in code; only demo builds carry them.
 */
interface DemoAlbum {
  artist: string;
  album: string;
  genre: string;
  language: string;
  country: string;
  releaseDate: string;
  titles: string[];
}

export const DEMO_ALBUMS: DemoAlbum[] = [
  { artist: "Northbound Lights", album: "Paper Lanterns", genre: "Indie Pop", language: "English", country: "Canada", releaseDate: "2021-04-16", titles: ["Paper Lanterns", "Summer in Reverse", "Glass Harbour", "Kite Season", "Small Hours"] },
  { artist: "Mira Sol", album: "Saltwater Hours", genre: "Electronic", language: "English", country: "Portugal", releaseDate: "2023-02-03", titles: ["Saltwater Hours", "Tidal", "Blue Room", "Afterglow Drive", "Coastline", "Static Bloom"] },
  { artist: "The Quiet Harbour", album: "Low Tide Letters", genre: "Folk", language: "English", country: "Ireland", releaseDate: "2019-09-27", titles: ["Low Tide Letters", "Rowan Street", "Lamplight", "The Long Way Home", "Weathervane"] },
  { artist: "Arjo Rahman", album: "Megher Chithi", genre: "Rock", language: "Bangla", country: "Bangladesh", releaseDate: "2020-06-12", titles: ["Megher Chithi", "Nodir Opare", "Shohor", "Brishti Rater Gaan", "Alo"] },
  { artist: "Kavya Rao", album: "Saawan Notes", genre: "Pop", language: "Hindi", country: "India", releaseDate: "2022-07-22", titles: ["Saawan", "Raat Ki Baat", "Khidki", "Chai Aur Baarish", "Safar"] },
  { artist: "Lumen Drift", album: "Glass Orbit", genre: "Ambient", language: "Instrumental", country: "Norway", releaseDate: "2024-01-19", titles: ["Glass Orbit", "Aurora Field", "Slow Satellite", "Polar Night", "Driftwood"] },
  { artist: "Velvet Static", album: "Night Bus Radio", genre: "Synthwave", language: "English", country: "United Kingdom", releaseDate: "2022-11-04", titles: ["Night Bus Radio", "Neon Rain", "Last Train Out", "Overpass", "Midnight Mile"] },
  { artist: "Ana Ferreira", album: "Casa Azul", genre: "Bossa Nova", language: "Portuguese", country: "Brazil", releaseDate: "2018-03-09", titles: ["Casa Azul", "Manhã de Sal", "Varanda", "Samba Lento", "Céu de Abril"] },
  { artist: "Mira Sol", album: "Moon Over Tiles", genre: "Electronic", language: "English", country: "Portugal", releaseDate: "2025-05-09", titles: ["Moon Over Tiles", "Slow Elevator", "Alfama at Two", "Glass of Water", "Undertow", "Every Window Lit"] },
  { artist: "Tomas Elk Trio", album: "Winter Telephone", genre: "Jazz", language: "Instrumental", country: "Sweden", releaseDate: "2017-11-24", titles: ["Winter Telephone", "Snow on the Line", "Hold Music", "Wrong Number Waltz", "Call Me in March"] },
  { artist: "Hana Mori", album: "Paper Umbrella", genre: "City Pop", language: "Japanese", country: "Japan", releaseDate: "2023-06-16", titles: ["紙の傘", "雨の駅", "Vinyl Weather", "午前二時の窓", "Crosswalk", "また明日"] },
  { artist: "The Copper Kettles", album: "Songs for a Long Table and Other Slow Recipes from the Back Kitchen", genre: "Folk", language: "English", country: "United Kingdom", releaseDate: "2021-10-01", titles: ["Set One More Place", "Bread and Salt", "The Night We Missed the Last Ferry and Walked Home Along the Harbour Wall", "Kettle Song", "Plum Season", "Washing Up"] },
  { artist: "Ritu Sen", album: "Kashphul", genre: "Classical", language: "Bangla", country: "Bangladesh", releaseDate: "2016-10-07", titles: ["কাশফুল", "শরতের আলো", "নৌকার ঘাট", "ভোরের রাগ", "ফেরা"] },
  { artist: "Delta Arcade", album: "Coin Slot Summer", genre: "Chiptune", language: "Instrumental", country: "United States", releaseDate: "2024-07-12", titles: ["Coin Slot Summer", "Insert Player Two", "Boardwalk 8-Bit", "High Score", "Salt and Solder", "Low Battery", "Continue?"] },
];

/** An album's file in demo-covers/ (DemoLibrary.kt names them the same way). */
export const coverFile = (album: string) => `${album.toLowerCase().replaceAll(" ", "-")}.jpg`;

/** Park–Miller: the same sequence on every run. */
export function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export interface DemoTrack extends Track {
  codec: string;
  genre: string;
  language: string;
  country: string;
  year: number;
}

/** `now` only dates when each song was added. */
export function demoTracks(now: number): DemoTrack[] {
  const rand = seeded(42);
  const tracks: DemoTrack[] = [];
  DEMO_ALBUMS.forEach((a, ai) => {
    a.titles.forEach((title, ti) => {
      const duration = Math.round(150 + rand() * 180);
      tracks.push({
        id: `demo-${ai}-${ti}`,
        fileName: `${title}.flac`,
        fileSize: Math.round(duration * 110_000),
        title,
        artist: a.artist,
        album: a.album,
        genre: a.genre,
        language: a.language,
        country: a.country,
        releaseDate: a.releaseDate,
        year: Number(a.releaseDate.slice(0, 4)),
        duration,
        sampleRate: 44100,
        codec: "FLAC",
        addedAt: now - (DEMO_ALBUMS.length - ai) * 9 * 86_400_000 - ti * 60_000,
        favorite: rand() < 0.25,
      });
    });
  });
  return tracks;
}

export const DEMO_PC = "d3m0-pc00-0000-0000-000000000001";
const PHONE = "d3m0-ph00-0000-0000-000000000002";
const WEB = "d3m0-web0-0000-0000-000000000003";

/** Invented devices for "Play time by device"; the one showing the demo is the PC. */
export const DEMO_DEVICES = new Map([
  [DEMO_PC, { name: "Windows PC", platform: "desktop" }],
  [PHONE, { name: "Pixel phone", platform: "android" }],
  [WEB, { name: "Web browser", platform: "web" }],
]);

/** Six months and a bit of listening up to `now`, mostly evenings, a little every morning. */
export function demoEvents(tracks: readonly Pick<Track, "id" | "duration">[], now: number): StatsEvent[] {
  const rand = seeded(7);
  const events: StatsEvent[] = [];
  for (let day = 200; day >= 0; day--) {
    if (rand() < 0.35) continue;
    const plays = 2 + Math.floor(rand() * 12);
    for (let p = 0; p < plays; p++) {
      const hour = rand() < 0.65 ? 18 + Math.floor(rand() * 5) : 7 + Math.floor(rand() * 3);
      const t = tracks[Math.floor(Math.pow(rand(), 1.7) * tracks.length)]!;
      const heard = t.duration * (0.55 + rand() * 0.45);
      const start = new Date(now - day * 86_400_000);
      start.setHours(hour, Math.floor(rand() * 60), 0, 0);
      if (start.getTime() > now) continue;
      events.push({
        id: `demo-ev-${day}-${p}`,
        trackId: t.id,
        playedAt: start.getTime(),
        durationPlayed: Math.round(heard),
        completed: heard >= t.duration * 0.9,
        // Picked from the day and play, not the random stream, so the rest of the data stays as it was.
        deviceId: hour < 12 ? PHONE : (day + p) % 5 === 0 ? WEB : DEMO_PC,
      });
    }
  }
  return events;
}
