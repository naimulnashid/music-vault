import { useEffect, useMemo, useState } from 'react';
import { STATS_RANGE_PRESETS, filterRange, rangeForPreset, systemZone, type StatsRangePreset, type StatsTrackMeta } from '@musicvault/core';
import { ExpandedHeatmap, setNavigator } from '@musicvault/ui';
import { Panel, StatsCharts } from '../../../../packages/ui/src/shared/components/StatsCharts';
import { Chips } from '../../../../packages/ui/src/shared/components/ui/Chips';
import { listeningDays } from '../../../../packages/ui/src/shared/components/listeningHeatmap';
import { formatDayLong, formatHours } from '../../../../packages/ui/src/shared/components/statsFormat';
import { DEMO_DEVICES, demoEvents, demoTracks } from '../../../../packages/ui/src/shared/lib/demoLibrary';

const PRESETS: StatsRangePreset[] = ['last7Days', 'last30Days', 'last90Days', 'thisYear', 'allTime'];
const HISTORY = '#listening-history';
/** The other four are the same chart again. */
const RANKINGS = ['Top albums', 'Top artists'];

const pageTheme = () =>
  document.documentElement.dataset.theme ?? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');

/** The page's theme, whether picked with the toggle or the system's. */
function usePageTheme(): string {
  const [theme, setTheme] = useState(pageTheme);
  useEffect(() => {
    const update = () => setTheme(pageTheme());
    const toggle = new MutationObserver(update);
    toggle.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    const system = matchMedia('(prefers-color-scheme: light)');
    system.addEventListener('change', update);
    return () => {
      toggle.disconnect();
      system.removeEventListener('change', update);
    };
  }, []);
  return theme;
}

/** The app's Statistics charts (the very components it runs) on its invented demo library. */
export function LiveCharts() {
  const theme = usePageTheme();
  const [preset, setPreset] = useState<StatsRangePreset>('last30Days');
  const [history, setHistory] = useState(false);
  const { now, events, metaById } = useMemo(() => {
    const now = Date.now();
    const tracks = demoTracks(now);
    const metaById = new Map<string, StatsTrackMeta>(
      tracks.map(({ id, title, artist, album, genre, year, language, country }) => [
        id,
        { id, title, artist, album, genre, year, language, country },
      ]),
    );
    return { now, events: demoEvents(tracks, now), metaById };
  }, []);
  const ranged = useMemo(() => {
    const { start, end } = rangeForPreset(preset, now, systemZone());
    return filterRange(events, start, end);
  }, [events, now, preset]);

  // The one link the charts keep here is the heat map's Expand.
  useEffect(() => setNavigator((href) => href === HISTORY && setHistory(true)), []);

  return (
    <div className="mv-theme" data-theme={theme} data-accent="violet">
      <div className="mv-page space-y-6 text-text">
      <Chips options={PRESETS.map((key) => ({ key, label: STATS_RANGE_PRESETS[key] }))} value={preset} onChange={setPreset} />
      <StatsCharts
        events={events}
        ranged={ranged}
        metaById={metaById}
        devices={DEMO_DEVICES}
        preset={preset}
        nowMs={now}
        rankings={RANKINGS}
        links={history ? undefined : { heatmap: HISTORY }}
      />
      {history && (
        <Panel title="Listening history">
          <ExpandedHeatmap daily={listeningDays(events, now)} format={formatHours} formatDay={formatDayLong} what="listening time" />
        </Panel>
      )}
      </div>
    </div>
  );
}
