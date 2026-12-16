'use client';

import { useMemo } from 'react';
import Link from '../nav';
import {
  WEEKS, DEFAULT_WEEK_START, dayLabels, recentBlock, expandedBlocks, blockLabel, heatLevel,
  type HeatmapBlock, type HeatmapDay, type WeekStart,
} from './heatmapRules';

/** Keep in step with WEEKS in heatmapRules.ts. */
const RANGE_LABEL = '6 months';

interface Shared {
  /** "38.6 GB", "4 h 12 m": the product's own formatter for one day's value. */
  format: (value: number) => string;
  /** "Thursday, 12 November 2026" for the tooltip. */
  formatDay: (iso: string) => string;
  /** What the map counts, for the accessible label: "data usage". */
  what: string;
  weekStart?: WeekStart;
  /** Where a click on a day goes (a timeline anchor, a day page). Optional. */
  dayHref?: (iso: string) => string;
}

/**
 * One block. Month labels, weekday labels and cells share ONE grid with
 * explicit placement, so nothing drifts out of alignment. Cells are fluid
 * (1fr columns, aspect-ratio 1): the grid fills the card's width and the cells
 * stay square at any width.
 *
 * Cells use native `title` tooltips on purpose. A styled, absolutely
 * positioned tooltip inside this grid adds layout width to the scroll
 * container even while hidden, which raises a phantom horizontal scrollbar.
 */
function Plot({
  block, max, label, format, formatDay, weekStart = DEFAULT_WEEK_START, dayHref,
}: Shared & { block: HeatmapBlock; max: number; label: string }) {
  return (
    <div className="heatmap-scroll">
      <div
        className="heatmap-plot"
        role="img"
        aria-label={label}
        style={{ gridTemplateColumns: `var(--hm-daycol) repeat(${WEEKS}, minmax(var(--hm-cell-min), 1fr))` }}
      >
        {block.months.map((mark) => {
          // A label needs about three columns. One that starts later than
          // that is anchored to the right edge so it cannot overflow the grid.
          const atEnd = mark.column > WEEKS - 3;
          return (
            <span key={`${mark.label}-${mark.column}`} aria-hidden
              className={`heatmap-month${atEnd ? ' heatmap-month--end' : ''}`}
              style={{ gridColumn: atEnd ? `${WEEKS - 1} / -1` : mark.column + 2, gridRow: 1 }}>
              {mark.label}
            </span>
          );
        })}
        {dayLabels(weekStart).map((day, i) => (
          <span key={day} className="heatmap-day" aria-hidden style={{ gridColumn: 1, gridRow: i + 2 }}>
            {day}
          </span>
        ))}
        {block.cells.map((cell) => {
          if (cell.hidden) return null;
          const title = cell.known
            ? `${formatDay(cell.date)}: ${format(cell.total)}`
            : `${formatDay(cell.date)}: no data`;
          const style = {
            gridColumn: cell.column + 2,
            gridRow: cell.row + 2,
            background: cell.known ? `var(--hm-${heatLevel(cell.total, max)})` : 'var(--hm-none)',
          };
          return dayHref && cell.known ? (
            <Link key={cell.date} href={dayHref(cell.date)} className="heatmap-cell" title={title}
              aria-label={title} style={style} />
          ) : (
            <span key={cell.date} className="heatmap-cell" title={title}
              data-nodata={!cell.known} style={style} />
          );
        })}
      </div>
    </div>
  );
}

/** Summary left, Expand centred, scale right: one row, never a row of its own. */
export function HeatmapLegend({ summary, children }: { summary: string; children?: React.ReactNode }) {
  return (
    <div className="heatmap-legend">
      <span className="heatmap-summary tabular">{summary}</span>
      <span className="heatmap-legend-middle">{children}</span>
      <span className="heatmap-scale">
        Less
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <span key={n} className="heatmap-swatch" style={{ background: `var(--hm-${n})` }} />
        ))}
        More
      </span>
    </div>
  );
}

/**
 * Short on purpose: the legend row is three columns and this is one of them,
 * so a long sentence wraps. The card's title already says what and how long.
 */
function summaryOf(total: number, activeDays: number, format: (v: number) => string, span: string) {
  return `${format(total)} · ${activeDays} active ${activeDays === 1 ? 'day' : 'days'}${span ? ` ${span}` : ''}`;
}

/** The overview card. Expand is always shown when a link is given. */
export function ActivityHeatmap({
  daily, expandHref, ...shared
}: Shared & { daily: HeatmapDay[]; expandHref?: string }) {
  const block = useMemo(
    () => recentBlock(daily, undefined, shared.weekStart ?? DEFAULT_WEEK_START),
    [daily, shared.weekStart],
  );
  return (
    <div className="heatmap">
      <Plot {...shared} block={block} max={block.peak}
        label={`Daily ${shared.what} over the last ${RANGE_LABEL}`} />
      <HeatmapLegend summary={summaryOf(block.total, block.activeDays, shared.format, '')}>
        {expandHref && <Link href={expandHref} className="chip chip--small">Expand</Link>}
      </HeatmapLegend>
    </div>
  );
}

/**
 * The full history: blocks of the card's width stacked oldest first, so the
 * latest dates are at the bottom. One colour scale across every block, so a
 * shade means the same amount in each.
 */
export function ExpandedHeatmap({ daily, ...shared }: Shared & { daily: HeatmapDay[] }) {
  const { blocks, max, total, activeDays } = useMemo(() => {
    const all = expandedBlocks(daily, undefined, shared.weekStart ?? DEFAULT_WEEK_START);
    return {
      blocks: all,
      max: Math.max(0, ...all.map((b) => b.peak)),
      total: all.reduce((s, b) => s + b.total, 0),
      activeDays: all.reduce((s, b) => s + b.activeDays, 0),
    };
  }, [daily, shared.weekStart]);

  return (
    // The same root class as the card: it defines the column variables the
    // plot's grid template reads. Without it the template is invalid and the
    // grid falls back to content-sized columns (found by rendering, 2026-11-12).
    <div className="heatmap">
      {blocks.map((block) => {
        const label = blockLabel(block);
        return (
          <section key={block.first} className="heatmap-block">
            <h3 className="heatmap-block-head">
              <span>{label}</span>
              <span className="heatmap-block-total tabular">{shared.format(block.total)}</span>
            </h3>
            <Plot {...shared} block={block} max={max} label={`Daily ${shared.what}, ${label}`} />
          </section>
        );
      })}
      <HeatmapLegend summary={summaryOf(total, activeDays, shared.format,
        blocks[0] ? `since ${blocks[0].first}` : '')} />
    </div>
  );
}
