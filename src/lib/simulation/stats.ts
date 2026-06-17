import type { SimulationResult, TrackedSeries } from "../types";

export type SeriesStats = {
  mean: number;
  median: number;
  min: number;
  max: number;
};

export function mean(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

export function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const sorted = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export function seriesStats(values: number[]): SeriesStats {
  if (values.length === 0) {
    return { mean: 0, median: 0, min: 0, max: 0 };
  }
  return {
    mean: mean(values),
    median: median(values),
    min: Math.min(...values),
    max: Math.max(...values),
  };
}

/**
 * Pull the per-step value of each tracked node out of a finished simulation
 * run. Nodes that never held a value default to 0 for that step.
 */
export function buildTrackedSeries(
  result: SimulationResult,
  tracked: { id: string; label: string }[],
): TrackedSeries[] {
  return tracked.map((node) => ({
    nodeId: node.id,
    label: node.label,
    values: result.steps.map((step) => step.poolValues[node.id] ?? 0),
  }));
}

/**
 * Render tracked series as a CSV table with a leading `step` column. Labels are
 * quoted so commas/quotes inside a node name don't corrupt the columns.
 */
export function seriesToCsv(series: TrackedSeries[]): string {
  const rowCount = series.reduce((m, s) => Math.max(m, s.values.length), 0);
  const escape = (s: string) => `"${s.replace(/"/g, '""')}"`;

  const header = ["step", ...series.map((s) => escape(s.label))].join(",");
  const rows: string[] = [header];

  for (let i = 0; i < rowCount; i++) {
    const cells = [String(i + 1), ...series.map((s) => String(s.values[i] ?? ""))];
    rows.push(cells.join(","));
  }

  return rows.join("\n");
}
