'use client';

import { useState } from 'react';
import Link from '../nav';
import { useRouter } from '../nav';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, type TooltipContentProps } from 'recharts';
import { ChartTooltip } from './Charts';
import { donutSlices, type DonutItem, type DonutSlice } from './donutRules';

/**
 * The one donut (rulebook: components, "Donut"). Recharts v3.
 *
 * - A slice or its legend row opens that item's detail page. The legend rows
 *   are real links, which is the keyboard route: SVG sectors are not focusable.
 * - Pointing at a slice or a legend row fades every other slice AND its row.
 * - Top nine plus "Others"; the remainder is neutral grey and links nowhere.
 *   Where the legend has logos it shows "+N" in the logo's place; its tooltip
 *   always says how many items it combines.
 * - The total sits in the hole as real text, and the tooltip is stacked above
 *   it (see .donut-ring in components.css), so the two never overlap.
 */
export function Donut({
  items, label, format, centerLabel, height = 260, renderMark,
}: {
  items: DonutItem[];
  /** Accessible name: "Share of spend by project". */
  label: string;
  /** The product's formatter for a value: "$12.40", "38.6 GB". */
  format: (value: number) => string;
  /** Under the total: (count) => "across 12 projects". */
  centerLabel: (itemCount: number) => string;
  height?: number;
  /** A 22px logo or monogram for a legend row. Optional. */
  renderMark?: (slice: DonutSlice) => React.ReactNode;
}) {
  // Above the early return: it is a hook, and the empty case bails out below.
  const [active, setActive] = useState<string | null>(null);
  const router = useRouter();
  const { slices, total, itemCount } = donutSlices(items);
  if (!slices.length) return null;

  const tooltip = ({ active: on, payload }: TooltipContentProps) => {
    if (!on || !payload?.length) return null;
    const s = payload[0]!.payload as DonutSlice;
    return (
      <ChartTooltip
        title={s.name}
        mark={<span className="swatch" style={{ background: s.color }} aria-hidden />}
        figure={`${s.share.toFixed(1)}%`}
        tag={format(s.value)}
        note={s.remainder ? `the ${s.count} smallest, combined` : undefined}
      />
    );
  };

  return (
    <figure className="donut-layout" aria-label={label}>
      <div className="donut-ring" style={{ height }}>
        <ResponsiveContainer width="100%" height={height}>
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              innerRadius="62%"
              outerRadius="94%"
              paddingAngle={1.2}
              stroke="var(--surface)"
              strokeWidth={2}
              startAngle={90}
              endAngle={-270}
              animationDuration={850}
              animationEasing="ease-out"
              onMouseEnter={(_e: unknown, i: number) => setActive(slices[i]?.id ?? null)}
              onMouseLeave={() => setActive(null)}
              onClick={(_e: unknown, i: number) => {
                const s = slices[i];
                if (s?.href && !s.remainder) router.push(s.href);
              }}
            >
              {slices.map((s) => (
                <Cell
                  key={s.id}
                  fill={s.color}
                  // Fading toward the panel, not filtering: cheap, and it reads
                  // as "darker" on black and "paler" on white.
                  fillOpacity={active === null || active === s.id ? 1 : 0.28}
                  cursor={s.href && !s.remainder ? 'pointer' : 'default'}
                />
              ))}
            </Pie>
            <Tooltip content={tooltip} />
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-center" aria-hidden>
          <div className="donut-center-value tabular">{format(total)}</div>
          <div className="donut-center-label">{centerLabel(itemCount)}</div>
        </div>
      </div>

      <ul className="donut-legend" data-marks={!!renderMark}>
        {slices.map((s) => {
          const row = (
            <>
              <span className="swatch" style={{ background: s.color }} aria-hidden />
              {/* The slot is on every row or on none, so the columns never shift. */}
              {renderMark && (
                <span className="donut-legend-mark" aria-hidden>
                  {s.remainder ? <span className="donut-legend-more tabular">+{s.count}</span> : renderMark(s)}
                </span>
              )}
              <span className="donut-legend-name" title={s.name}>{s.name}</span>
              <span className="donut-legend-value tabular">{format(s.value)}</span>
              <span className="donut-legend-share tabular">{s.share.toFixed(1)}%</span>
            </>
          );
          return (
            <li
              key={s.id}
              className={'donut-legend-row' + (active !== null && active !== s.id ? ' is-dim' : '')}
              onMouseEnter={() => setActive(s.id)}
              onMouseLeave={() => setActive(null)}
            >
              {s.href && !s.remainder
                ? <Link className="donut-legend-entry" href={s.href}>{row}</Link>
                : <div className="donut-legend-entry">{row}</div>}
            </li>
          );
        })}
      </ul>
    </figure>
  );
}
