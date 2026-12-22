import { emptySmartRules, evaluateSmartRules, type RuleTrackInput, type SmartRules } from "@musicvault/core";
import type { Playlist, Track } from "@app/types";

interface HistoryData {
  playCounts: Record<string, number>;
  lastPlayedAt: Record<string, number>;
}

function toRuleInput(track: Track, history: HistoryData): RuleTrackInput {
  return {
    id: track.id,
    title: track.title,
    artist: track.artist,
    album: track.album,
    genre: track.genre,
    language: track.language,
    country: track.country,
    featuredArtists: track.featuredArtists,
    subgenre: track.subgenre,
    secondaryGenres: track.secondaryGenres,
    mood: track.mood,
    vocals: track.vocals,
    year: track.year,
    duration: track.duration,
    playCount: history.playCounts[track.id] ?? 0,
    addedAt: track.addedAt,
    lastPlayedAt: history.lastPlayedAt[track.id],
    favorite: Boolean(track.favorite),
  };
}

/** A playlist's songs in its own order: the rules' matches for a smart one, the saved list otherwise. */
export function tracksOfPlaylist(playlist: Playlist, tracks: Track[], history: HistoryData): Track[] {
  if (playlist.isSmart) return evaluateSmartPlaylist(playlist.smartRules ?? emptySmartRules(), tracks, history);
  const byId = new Map(tracks.map((t) => [t.id, t]));
  return playlist.trackIds.map((id) => byId.get(id)).filter((t): t is Track => Boolean(t));
}

/** Run a smart playlist's rules against the library, returning full tracks in rule order. */
export function evaluateSmartPlaylist(rules: SmartRules, tracks: Track[], history: HistoryData): Track[] {
  const ids = evaluateSmartRules(rules, tracks.map((t) => toRuleInput(t, history)), Date.now());
  const byId = new Map(tracks.map((t) => [t.id, t]));
  return ids.map((id) => byId.get(id)).filter((t): t is Track => Boolean(t));
}
