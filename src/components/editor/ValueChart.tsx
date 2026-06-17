"use client";

import { useMemo } from "react";
import type { SimulationResult } from "@/lib/types";

type ValueChartProps = {
  result: SimulationResult | null;
  currentStep: number;
  poolLabels: Record<string, string>;
};

export const SERIES_COLORS = [
  "#6366f1",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#06b6d4",
  "#a855f7",
  "#ec4899",
  "#84cc16",
];

// SVG viewBox dimensions; the chart scales to its container width.
const W = 320;
const H = 150;
const PAD = { l: 36, r: 8, t: 10, b: 18 };

function niceMax(value: number): number {
  if (value <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(value)));
  const n = value / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * pow;
}

export function ValueChart({ result, currentStep, poolLabels }: ValueChartProps) {
  const ids = useMemo(
    () => (result ? Object.keys(result.finalPoolValues) : []),
    [result],
  );

  const model = useMemo(() => {
    if (!result || result.steps.length === 0 || ids.length === 0) return null;

    const total = result.totalSteps;
    // Stable y-axis: scale to the whole run, not just what's drawn so far.
    let max = 0;
    for (const step of result.steps) {
      for (const id of ids) {
        const v = step.poolValues[id] ?? 0;
        if (v > max) max = v;
      }
    }
    const yMax = niceMax(max);

    const innerW = W - PAD.l - PAD.r;
    const innerH = H - PAD.t - PAD.b;
    const x = (stepIndex: number) =>
      PAD.l + (total <= 1 ? 0 : (stepIndex / (total - 1)) * innerW);
    const y = (value: number) =>
      PAD.t + innerH - (yMax <= 0 ? 0 : (value / yMax) * innerH);

    const visible = Math.max(1, Math.min(currentStep, result.steps.length));
    const series = ids.map((id, i) => {
      const pts: string[] = [];
      for (let s = 0; s < visible; s++) {
        const v = result.steps[s].poolValues[id] ?? 0;
        pts.push(`${x(s).toFixed(1)},${y(v).toFixed(1)}`);
      }
      const last = result.steps[visible - 1]?.poolValues[id] ?? 0;
      return {
        id,
        color: SERIES_COLORS[i % SERIES_COLORS.length],
        points: pts.join(" "),
        last,
      };
    });

    return { yMax, x, y, innerH, series, cursorX: x(visible - 1) };
  }, [result, ids, currentStep]);

  if (!model) {
    return (
      <p className="px-1 text-xs text-zinc-600">
        Run the simulation to chart values over time.
      </p>
    );
  }

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        preserveAspectRatio="none"
      >
        {/* horizontal gridlines + y labels */}
        {[0, 0.5, 1].map((f) => {
          const gy = PAD.t + model.innerH * (1 - f);
          return (
            <g key={f}>
              <line
                x1={PAD.l}
                y1={gy}
                x2={W - PAD.r}
                y2={gy}
                stroke="#27272a"
                strokeWidth={1}
              />
              <text
                x={PAD.l - 4}
                y={gy + 3}
                textAnchor="end"
                fontSize={8}
                fill="#71717a"
              >
                {Math.round(model.yMax * f)}
              </text>
            </g>
          );
        })}

        {/* current-step cursor */}
        <line
          x1={model.cursorX}
          y1={PAD.t}
          x2={model.cursorX}
          y2={H - PAD.b}
          stroke="#3f3f46"
          strokeWidth={1}
          strokeDasharray="2 2"
        />

        {model.series.map((s) => (
          <polyline
            key={s.id}
            points={s.points}
            fill="none"
            stroke={s.color}
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
      </svg>

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {model.series.map((s) => (
          <div key={s.id} className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: s.color }}
            />
            <span className="text-[11px] text-zinc-400">
              {poolLabels[s.id] ?? s.id}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-zinc-200">
              {s.last.toFixed(1)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
