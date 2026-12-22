import type { StatsEvent, Track } from "@musicvault/core";

/**
 * The invented library: made-up artists, albums and titles, with a listening
 * history generated from fixed seeds, so it is the same on every run and
 * nobody's. The web app's demo build shows it (apps/web/src/lib/demo.ts) and
 * the landing page draws its live charts from it (apps/site).
 */
interface DemoAlbum {
  artist: string;
  album: string;
  genre: string;
  language: string;
  country: string;
  releaseDate: string;
  colors: [string, string];
  titles: string[];
}

export const DEMO_ALBUMS: DemoAlbum[] = [
  { artist: "Northbound Lights", album: "Paper Lanterns", genre: "Indie Pop", language: "English", country: "Canada", releaseDate: "2021-04-16", colors: ["#f59e0b", "#db2777"], titles: ["Paper Lanterns", "Summer in Reverse", "Glass Harbour", "Kite Season", "Small Hours"] },
  { artist: "Mira Sol", album: "Saltwater Hours", genre: "Electronic", language: "English", country: "Portugal", releaseDate: "2023-02-03", colors: ["#22d3ee", "#4f46e5"], titles: ["Saltwater Hours", "Tidal", "Blue Room", "Afterglow Drive", "Coastline", "Static Bloom"] },
  { artist: "The Quiet Harbour", album: "Low Tide Letters", genre: "Folk", language: "English", country: "Ireland", releaseDate: "2019-09-27", colors: ["#a3e635", "#0f766e"], titles: ["Low Tide Letters", "Rowan Street", "Lamplight", "The Long Way Home", "Weathervane"] },
  { artist: "Arjo Rahman", album: "Megher Chithi", genre: "Rock", language: "Bangla", country: "Bangladesh", releaseDate: "2020-06-12", colors: ["#fb7185", "#7c2d12"], titles: ["Megher Chithi", "Nodir Opare", "Shohor", "Brishti Rater Gaan", "Alo"] },
  { artist: "Kavya Rao", album: "Saawan Notes", genre: "Pop", language: "Hindi", country: "India", releaseDate: "2022-07-22", colors: ["#c084fc", "#be185d"], titles: ["Saawan", "Raat Ki Baat", "Khidki", "Chai Aur Baarish", "Safar"] },
  { artist: "Lumen Drift", album: "Glass Orbit", genre: "Ambient", language: "Instrumental", country: "Norway", releaseDate: "2024-01-19", colors: ["#93c5fd", "#1e1b4b"], titles: ["Glass Orbit", "Aurora Field", "Slow Satellite", "Polar Night", "Driftwood"] },
  { artist: "Velvet Static", album: "Night Bus Radio", genre: "Synthwave", language: "English", country: "United Kingdom", releaseDate: "2022-11-04", colors: ["#f472b6", "#312e81"], titles: ["Night Bus Radio", "Neon Rain", "Last Train Out", "Overpass", "Midnight Mile"] },
  { artist: "Ana Ferreira", album: "Casa Azul", genre: "Bossa Nova", language: "Portuguese", country: "Brazil", releaseDate: "2018-03-09", colors: ["#2dd4bf", "#1d4ed8"], titles: ["Casa Azul", "Manhã de Sal", "Varanda", "Samba Lento", "Céu de Abril"] },
];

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
