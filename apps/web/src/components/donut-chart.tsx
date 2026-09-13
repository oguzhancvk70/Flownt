"use client";

import { useState } from "react";

export interface DonutDatum {
  label: string;
  value: number;
}

interface DonutChartProps {
  title: string;
  data: DonutDatum[];
  currency: string;
  size?: number;
}

// Dala is void-black with one primary accent (electric iris) and one
// highlight (saffron): the largest slice takes the accent, the second the
// highlight, the rest step down through the neutral text ramp — an
// "emphasis" encoding, not a multi-hue categorical set. Every slice still
// carries a visible legend label so identity never rests on color alone.
const SERIES_COLORS = ["#6a00f4", "#ffd6a5", "#fff4e8", "#9d5cff", "#cbb8e6", "rgba(255,214,165,0.45)"];
const OTHER_COLOR = "rgba(255,214,165,0.18)";
const MAX_SLICES = 6;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const angleRad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(angleRad), y: cy + r * Math.sin(angleRad) };
}

function donutSegmentPath(cx: number, cy: number, rOuter: number, rInner: number, startAngle: number, endAngle: number) {
  const clampedEnd = Math.min(endAngle, startAngle + 359.9);
  const largeArc = clampedEnd - startAngle > 180 ? 1 : 0;
  const p1 = polarToCartesian(cx, cy, rOuter, clampedEnd);
  const p2 = polarToCartesian(cx, cy, rOuter, startAngle);
  const p3 = polarToCartesian(cx, cy, rInner, startAngle);
  const p4 = polarToCartesian(cx, cy, rInner, clampedEnd);
  return [
    `M ${p1.x} ${p1.y}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 0 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 1 ${p4.x} ${p4.y}`,
    "Z",
  ].join(" ");
}

function formatMoney(value: number, currency: string) {
  return `${value.toLocaleString(undefined, { maximumFractionDigits: 0 })} ${currency}`;
}

export function DonutChart({ title, data, currency, size = 168 }: DonutChartProps) {
  const [hovered, setHovered] = useState<number | null>(null);

  const positive = data.filter((d) => d.value > 0).sort((a, b) => b.value - a.value);
  const head = positive.slice(0, MAX_SLICES);
  const tail = positive.slice(MAX_SLICES);
  const otherValue = tail.reduce((acc, d) => acc + d.value, 0);
  const slices: (DonutDatum & { color: string })[] = head.map((d, i) => ({ ...d, color: SERIES_COLORS[i]! }));
  if (otherValue > 0) slices.push({ label: "Diğer", value: otherValue, color: OTHER_COLOR });

  const total = slices.reduce((acc, d) => acc + d.value, 0);

  if (total === 0 || slices.length === 0) {
    return (
      <div className="donut-card">
        <h3>{title}</h3>
        <p className="empty-state">—</p>
      </div>
    );
  }

  const rOuter = size / 2;
  const rInner = rOuter * 0.62;
  const gap = 1.6; // degrees of surface-colored separation between slices

  let cursor = 0;
  const segments = slices.map((slice, i) => {
    const fraction = slice.value / total;
    const startAngle = cursor + gap / 2;
    cursor += fraction * 360;
    const endAngle = Math.max(startAngle, cursor - gap / 2);
    return { ...slice, startAngle, endAngle, index: i };
  });

  const active = hovered !== null ? segments[hovered] : null;

  return (
    <div className="donut-card">
      <h3>{title}</h3>
      <div className="donut-body">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={title}>
          {segments.map((seg) => (
            <path
              key={seg.label}
              d={donutSegmentPath(rOuter, rOuter, rOuter, rInner, seg.startAngle, seg.endAngle)}
              fill={seg.color}
              tabIndex={0}
              className={`donut-segment ${hovered === seg.index ? "donut-segment--active" : ""}`}
              onMouseEnter={() => setHovered(seg.index)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(seg.index)}
              onBlur={() => setHovered(null)}
            >
              <title>
                {seg.label}: {formatMoney(seg.value, currency)} ({((seg.value / total) * 100).toFixed(1)}%)
              </title>
            </path>
          ))}
          <text x={rOuter} y={rOuter - 6} textAnchor="middle" className="donut-center-label">
            {active ? active.label : "Toplam"}
          </text>
          <text x={rOuter} y={rOuter + 14} textAnchor="middle" className="donut-center-value">
            {formatMoney(active ? active.value : total, currency)}
          </text>
        </svg>

        <ul className="donut-legend">
          {segments.map((seg) => (
            <li
              key={seg.label}
              className={`donut-legend-row ${hovered === seg.index ? "donut-legend-row--active" : ""}`}
              onMouseEnter={() => setHovered(seg.index)}
              onMouseLeave={() => setHovered(null)}
            >
              <span className="donut-legend-swatch" style={{ background: seg.color }} />
              <span className="donut-legend-label">{seg.label}</span>
              <span className="donut-legend-value">{((seg.value / total) * 100).toFixed(0)}%</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
