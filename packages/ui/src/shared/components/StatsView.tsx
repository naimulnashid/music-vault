import { useEffect, useMemo, useState } from "react";
import { Play } from "lucide-react";
import { filterRange, rangeForPreset, rankTracks, systemZone, STATS_RANGE_PRESETS, type StatsRangePreset } from "@musicvault/core";
import { useStatsStore } from "@app/store/statsStore";
import { useLibraryStore } from "@app/store/libraryStore";
import { usePlayerStore } from "@app/store/playerStore";
import { useUiStore } from "@app/store/uiStore";
import { useAuthStore } from "@app/store/authStore";
import { ViewHeader } from "./ViewHeader";
import { Button } from "./ui/Button";
import { Chips } from "./ui/Chips";
import { Panel, StatsCharts, type StatsLinks } from "./StatsCharts";
import { formatHours } from "./statsFormat";
import { HEATMAP_HREF, artistHref, groupHref } from "./statsNav";

const PRESET_ORDER: StatsRangePreset[] = ["last7Days", "last30Days", "last90Days", "thisYear", "allTime"];

const LINKS: StatsLinks = { heatmap: HEATMAP_HREF, artist: artistHref, group: groupHref };


export function StatsView() {
  const events = useStatsStore((s) => s.events);
  const metaById = useStatsStore((s) => s.metaById);
  const devices = useStatsStore((s) => s.devices);
  const loaded = useStatsStore((s) => s.loaded);
  const load = useStatsStore((s) => s.load);
  const thisDevice = useAuthStore((s) => s.deviceId);
  const showRecap = useUiStore((s) => s.showRecap);
  const [preset, setPreset] = useState<StatsRangePreset>("last30Days");

  useEffect(() => {
    void load();
  }, [load]);

  const nowMs = Date.now();
  const zone = useMemo(() => systemZone(), []);

  const ranged = useMemo(() => {
    const { start, end } = rangeForPreset(preset, nowMs, zone);
    return filterRange(events, start, end);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, preset]);

  const topTracks = useMemo(() => rankTracks(ranged, metaById, "time", 10), [ranged, metaById]);
  const libraryTracks = useLibraryStore((s) => s.tracks);
  const playQueue = usePlayerStore((s) => s.playQueue);
  const libraryById = useMemo(() => new Map(libraryTracks.map((t) => [t.id, t])), [libraryTracks]);
  /** Plays the clicked song, with the rest of the top list queued after it. */
  const playTop = (trackId: string) => {
    const list = topTracks.map((t) => libraryById.get(t.trackId)).filter((t) => t !== undefined);
    const index = list.findIndex((t) => t.id === trackId);
    if (index >= 0) playQueue(list, index);
  };

  return (
    <div className="h-full overflow-y-auto">
      <ViewHeader title="Statistics">
        <Button size="lg" variant="secondary" onClick={showRecap}>
          Yearly recap
        </Button>
      </ViewHeader>

      <div className="flex-1 px-6 md:px-8 pb-8 space-y-6">
        <Chips
          options={PRESET_ORDER.map((key) => ({ key, label: STATS_RANGE_PRESETS[key] }))}
          value={preset}
          onChange={setPreset}
        />

        {loaded && events.length === 0 ? (
          <div className="rounded-card border border-border bg-surface p-6 text-small text-text-dim">
            No plays recorded yet. Statistics, streaks and the yearly recap build up as you listen, on every signed-in device.
          </div>
        ) : (
          <>
            <StatsCharts
              events={events}
              ranged={ranged}
              metaById={metaById}
              devices={devices}
              thisDevice={thisDevice}
              preset={preset}
              nowMs={nowMs}
              links={LINKS}
            />

            <Panel title="Top tracks">
              {topTracks.length === 0 ? (
                <p className="text-small text-text-dim">Nothing played in this range.</p>
              ) : (
                <div className="-mx-2 divide-y divide-border">
                  {topTracks.map((t, i) => (
                    <button
                      key={t.trackId}
                      onClick={() => playTop(t.trackId)}
                      disabled={!libraryById.has(t.trackId)}
                      title={libraryById.has(t.trackId) ? "Play" : "No longer in your library"}
                      className="group w-full flex items-center gap-3 px-2 py-2.5 text-small text-left rounded-control hover:bg-surface-hover transition-colors disabled:hover:bg-transparent"
                    >
                      <span className="w-6 flex justify-end text-text-dim tabular-nums">
                        {libraryById.has(t.trackId) ? (
                          <>
                            <span className="group-hover:hidden">{i + 1}</span>
                            <Play className="hidden group-hover:block w-4 h-4 fill-current text-text" />
                          </>
                        ) : (
                          i + 1
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate">{t.title}</div>
                        <div className="truncate text-caption text-text-dim">
                          {t.artist} · {t.album}
                        </div>
                      </div>
                      <span className="shrink-0 text-caption text-text-dim tabular-nums">
                        {formatHours(t.listenSeconds)} · {t.plays}×
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </Panel>
          </>
        )}
      </div>
    </div>
  );
}
