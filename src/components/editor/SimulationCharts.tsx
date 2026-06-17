"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  X,
  Eraser,
  Maximize2,
  Minimize2,
  Download,
  FileSpreadsheet,
  Save,
  Trash2,
  Eye,
} from "lucide-react";
import type {
  SimulationResult,
  SimulationRun,
  SimulationRunInput,
} from "@/lib/types";
import { seriesStats, seriesToCsv } from "@/lib/simulation/stats";
import { SERIES_COLORS } from "./ValueChart";

type ChartNode = { id: string; label: string };

type SimulationChartsProps = {
  result: SimulationResult | null;
  currentStep: number;
  totalSteps: number;
  /** Pools + traders — every node that can be tracked. */
  trackableNodes: ChartNode[];
  trackedIds: string[];
  onToggleTracked: (id: string) => void;
  onScrub: (step: number) => void;
  onClear: () => void;
  onClose: () => void;
  savedRuns: SimulationRun[];
  onSaveRun?: (run: SimulationRunInput) => Promise<void>;
  onDeleteRun?: (id: string) => Promise<void>;
};

type DisplaySeries = {
  nodeId: string;
  label: string;
  color: string;
  values: number[];
};

const PAD = { l: 44, r: 14, t: 14, b: 24 };
const SVG_NS = "http://www.w3.org/2000/svg";

function colorFor(index: number): string {
  return SERIES_COLORS[index % SERIES_COLORS.length];
}

function niceMax(value: number): number {
  if (value <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(value)));
  const n = value / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * pow;
}

function fmt(n: number): string {
  if (!Number.isFinite(n)) return "0";
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

// Track an element's pixel size so the chart can be drawn in real coordinates
// (crisp text, no aspect-ratio distortion).
function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () =>
      setSize({ width: el.clientWidth, height: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return [ref, size] as const;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function exportSvgToPng(
  svg: SVGSVGElement,
  width: number,
  height: number,
  filename: string,
) {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", SVG_NS);
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));

  const bg = document.createElementNS(SVG_NS, "rect");
  bg.setAttribute("width", String(width));
  bg.setAttribute("height", String(height));
  bg.setAttribute("fill", "#09090b");
  clone.insertBefore(bg, clone.firstChild);

  const xml = new XMLSerializer().serializeToString(clone);
  const bytes = new TextEncoder().encode(xml);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  const dataUrl = `data:image/svg+xml;base64,${btoa(binary)}`;

  const img = new Image();
  img.onload = () => {
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const cx = canvas.getContext("2d");
    if (!cx) return;
    cx.scale(scale, scale);
    cx.drawImage(img, 0, 0);
    canvas.toBlob((blob) => {
      if (blob) triggerDownload(blob, filename);
    });
  };
  img.src = dataUrl;
}

export function SimulationCharts({
  result,
  currentStep,
  totalSteps,
  trackableNodes,
  trackedIds,
  onToggleTracked,
  onScrub,
  onClear,
  onClose,
  savedRuns,
  onSaveRun,
  onDeleteRun,
}: SimulationChartsProps) {
  const [height, setHeight] = useState(300);
  const [expanded, setExpanded] = useState(false);
  const [viewingRunId, setViewingRunId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [chartRef, chartSize] = useSize<HTMLDivElement>();
  const svgRef = useRef<SVGSVGElement>(null);
  const resizingRef = useRef<{ startY: number; startH: number } | null>(null);

  // If the viewed run is deleted, `find` returns undefined and we fall back to
  // the live view automatically — no extra state sync needed.
  const activeRun = useMemo(
    () => (viewingRunId ? savedRuns.find((r) => r.id === viewingRunId) ?? null : null),
    [viewingRunId, savedRuns],
  );
  const live = activeRun === null;

  const trackedSet = useMemo(() => new Set(trackedIds), [trackedIds]);

  // Stable color per trackable node, independent of which are currently on.
  const colorByNode = useMemo(() => {
    const map = new Map<string, string>();
    trackableNodes.forEach((n, i) => map.set(n.id, colorFor(i)));
    return map;
  }, [trackableNodes]);

  const series = useMemo<DisplaySeries[]>(() => {
    if (activeRun) {
      return activeRun.series.map((s, i) => ({
        nodeId: s.nodeId,
        label: s.label,
        color: colorByNode.get(s.nodeId) ?? colorFor(i),
        values: s.values,
      }));
    }
    if (!result) return [];
    return trackableNodes
      .filter((n) => trackedSet.has(n.id))
      .map((n) => ({
        nodeId: n.id,
        label: n.label,
        color: colorByNode.get(n.id) ?? colorFor(0),
        values: result.steps.map((step) => step.poolValues[n.id] ?? 0),
      }));
  }, [activeRun, result, trackableNodes, trackedSet, colorByNode]);

  const domainSteps = activeRun ? activeRun.totalSteps : totalSteps;

  // How many points to draw: the live chart fills in as the playhead advances.
  const visibleCount = useMemo(() => {
    if (activeRun) {
      return Math.max(1, ...series.map((s) => s.values.length));
    }
    if (!result) return 0;
    return Math.max(1, Math.min(currentStep, result.steps.length));
  }, [activeRun, result, series, currentStep]);

  const cursorIndex = activeRun ? visibleCount - 1 : Math.max(0, visibleCount - 1);

  const yMax = useMemo(() => {
    let max = 0;
    for (const s of series) {
      for (const v of s.values) if (v > max) max = v;
    }
    return niceMax(max);
  }, [series]);

  const { width: W, height: H } = chartSize;
  const innerW = Math.max(0, W - PAD.l - PAD.r);
  const innerH = Math.max(0, H - PAD.t - PAD.b);

  const x = useCallback(
    (i: number) => PAD.l + (domainSteps <= 1 ? 0 : (i / (domainSteps - 1)) * innerW),
    [domainSteps, innerW],
  );
  const y = useCallback(
    (val: number) => PAD.t + innerH - (yMax <= 0 ? 0 : (val / yMax) * innerH),
    [innerH, yMax],
  );

  const xTicks = useMemo(() => {
    const count = Math.min(domainSteps, 8);
    if (count <= 1) return [0];
    const ticks: number[] = [];
    for (let i = 0; i < count; i++) {
      ticks.push(Math.round((i / (count - 1)) * (domainSteps - 1)));
    }
    return Array.from(new Set(ticks));
  }, [domainSteps]);

  const selectedSeries =
    series.find((s) => s.nodeId === selectedNodeId) ?? series[0] ?? null;
  const selectedValue = selectedSeries?.values[cursorIndex] ?? 0;

  // ----- dock resize -----
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = resizingRef.current;
      if (!drag) return;
      const delta = drag.startY - e.clientY;
      const max = Math.round(window.innerHeight * 0.8);
      setHeight(Math.max(180, Math.min(max, drag.startH + delta)));
    };
    const onUp = () => {
      resizingRef.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  // ----- exports -----
  const handleExportCsv = useCallback(() => {
    if (series.length === 0) return;
    const csv = seriesToCsv(series);
    triggerDownload(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
      `simulation-${Date.now()}.csv`,
    );
  }, [series]);

  const handleExportPng = useCallback(() => {
    if (svgRef.current && W > 0 && H > 0) {
      exportSvgToPng(svgRef.current, W, H, `simulation-${Date.now()}.png`);
    }
  }, [W, H]);

  const handleSaveRun = useCallback(async () => {
    if (!onSaveRun || !result || series.length === 0) return;
    setSaving(true);
    try {
      await onSaveRun({
        name: `Run ${savedRuns.length + 1}`,
        totalSteps,
        series: series.map((s) => ({
          nodeId: s.nodeId,
          label: s.label,
          values: s.values,
        })),
      });
    } finally {
      setSaving(false);
    }
  }, [onSaveRun, result, series, savedRuns.length, totalSteps]);

  const canSave = live && !!onSaveRun && !!result && series.length > 0;
  const hasChart = series.length > 0 && W > 0 && H > 0;

  const effectiveHeight = expanded ? Math.round(window.innerHeight * 0.7) : height;

  return (
    <div
      className="relative flex shrink-0 flex-col border-t border-zinc-800 bg-zinc-950"
      style={{ height: effectiveHeight }}
    >
      {/* drag-to-resize grip */}
      <div
        onPointerDown={(e) => {
          if (expanded) return;
          resizingRef.current = { startY: e.clientY, startH: height };
        }}
        className="group absolute -top-1 left-0 right-0 z-10 flex h-2 cursor-row-resize items-center justify-center"
        title="Drag to resize"
      >
        <div className="h-0.5 w-8 rounded-full bg-zinc-700 group-hover:bg-indigo-500" />
      </div>

      {/* header */}
      <div className="flex shrink-0 items-center gap-2 border-b border-zinc-800 px-3 py-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
          Simulation Charts
        </h3>
        {activeRun && (
          <span className="flex items-center gap-1.5 rounded-md bg-indigo-500/15 px-2 py-0.5 text-[11px] text-indigo-300">
            <Eye className="h-3 w-3" />
            Viewing {activeRun.name}
            <button
              onClick={() => setViewingRunId(null)}
              className="ml-1 underline hover:text-indigo-200"
            >
              back to live
            </button>
          </span>
        )}

        <div className="ml-auto flex items-center gap-1">
          {canSave && (
            <button
              onClick={handleSaveRun}
              disabled={saving}
              title="Save this run for later viewing"
              className="flex items-center gap-1.5 rounded-md bg-zinc-800 px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-700 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving…" : "Save run"}
            </button>
          )}
          <button
            onClick={handleExportCsv}
            disabled={series.length === 0}
            title="Export CSV"
            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-40"
          >
            <FileSpreadsheet className="h-4 w-4" />
          </button>
          <button
            onClick={handleExportPng}
            disabled={!hasChart}
            title="Export PNG"
            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
          </button>
          {live && (
            <button
              onClick={onClear}
              title="Clear simulation data"
              className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              <Eraser className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={() => setExpanded((e) => !e)}
            title={expanded ? "Collapse" : "Expand"}
            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            {expanded ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
          <button
            onClick={onClose}
            title="Close charts"
            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* chart column */}
        <div className="flex min-w-0 flex-1 flex-col p-3">
          <div ref={chartRef} className="min-h-0 flex-1">
            {hasChart ? (
              <svg
                ref={svgRef}
                width={W}
                height={H}
                viewBox={`0 0 ${W} ${H}`}
                fontFamily="ui-sans-serif, system-ui, sans-serif"
                className="block"
              >
                {/* horizontal gridlines + y labels */}
                {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                  const gy = PAD.t + innerH * (1 - f);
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
                        x={PAD.l - 6}
                        y={gy + 3}
                        textAnchor="end"
                        fontSize={10}
                        fill="#71717a"
                      >
                        {fmt(Math.round(yMax * f))}
                      </text>
                    </g>
                  );
                })}

                {/* x ticks */}
                {xTicks.map((t) => (
                  <text
                    key={t}
                    x={x(t)}
                    y={H - PAD.b + 14}
                    textAnchor="middle"
                    fontSize={10}
                    fill="#71717a"
                  >
                    {t + 1}
                  </text>
                ))}

                {/* playhead cursor */}
                {live && currentStep > 0 && (
                  <line
                    x1={x(cursorIndex)}
                    y1={PAD.t}
                    x2={x(cursorIndex)}
                    y2={H - PAD.b}
                    stroke="#52525b"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                )}

                {/* series */}
                {series.map((s) => {
                  const pts: string[] = [];
                  const n = Math.min(visibleCount, s.values.length);
                  for (let i = 0; i < n; i++) {
                    pts.push(`${x(i).toFixed(1)},${y(s.values[i]).toFixed(1)}`);
                  }
                  const lastVal = s.values[Math.min(cursorIndex, s.values.length - 1)] ?? 0;
                  return (
                    <g key={s.nodeId}>
                      <polyline
                        points={pts.join(" ")}
                        fill="none"
                        stroke={s.color}
                        strokeWidth={s.nodeId === selectedSeries?.nodeId ? 2.5 : 1.5}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                      {n > 0 && (
                        <circle
                          cx={x(n - 1)}
                          cy={y(lastVal)}
                          r={3}
                          fill={s.color}
                        />
                      )}
                    </g>
                  );
                })}
              </svg>
            ) : (
              <div className="flex h-full items-center justify-center text-center text-xs text-zinc-600">
                {trackedIds.length === 0 && live
                  ? "Track at least one node to chart it."
                  : "Play the simulation to chart tracked nodes over time."}
              </div>
            )}
          </div>

          {/* scrubber (live only) */}
          {live && result && (
            <div className="mt-2 flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={totalSteps}
                value={Math.min(currentStep, totalSteps)}
                onChange={(e) => onScrub(parseInt(e.target.value, 10))}
                className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-zinc-800 accent-indigo-500"
              />
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-zinc-400">
                Step {Math.min(currentStep, totalSteps)} / {totalSteps}
              </span>
            </div>
          )}

          {/* saved runs */}
          {savedRuns.length > 0 && (
            <div className="mt-2 flex items-center gap-2 overflow-x-auto pb-0.5">
              <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-zinc-600">
                Saved
              </span>
              {savedRuns.map((run) => (
                <div
                  key={run.id}
                  className={`flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] ${
                    run.id === viewingRunId
                      ? "border-indigo-500/50 bg-indigo-500/10 text-indigo-200"
                      : "border-zinc-800 bg-zinc-900 text-zinc-300"
                  }`}
                >
                  <button
                    onClick={() =>
                      setViewingRunId((cur) => (cur === run.id ? null : run.id))
                    }
                    className="max-w-[140px] truncate hover:text-white"
                    title={`${run.name} — ${new Date(run.createdAt).toLocaleString()}`}
                  >
                    {run.name}
                  </button>
                  {onDeleteRun && (
                    <button
                      onClick={() => onDeleteRun(run.id)}
                      title="Delete run"
                      className="text-zinc-500 hover:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* tracked nodes panel */}
        <div className="flex w-[300px] shrink-0 flex-col border-l border-zinc-800">
          <div className="flex shrink-0 items-center justify-between border-b border-zinc-800 px-3 py-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Tracked Nodes
            </h4>
            <span className="rounded-full bg-zinc-800 px-2 py-0.5 font-mono text-[11px] tabular-nums text-zinc-300">
              {live ? trackedIds.length : series.length}
            </span>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {/* stats table header */}
            <div className="grid grid-cols-[1fr_repeat(4,minmax(0,2.6rem))] gap-1 border-b border-zinc-800/70 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              <span />
              <span className="text-right">Mean</span>
              <span className="text-right">Med</span>
              <span className="text-right">Min</span>
              <span className="text-right">Max</span>
            </div>

            {live && trackableNodes.length === 0 && (
              <p className="px-3 py-3 text-xs text-zinc-600">
                Add a Pool or Trader node to track values.
              </p>
            )}

            {live
              ? trackableNodes.map((node) => {
                  const tracked = trackedSet.has(node.id);
                  const values = result
                    ? result.steps.map((s) => s.poolValues[node.id] ?? 0)
                    : [];
                  const stats = seriesStats(values);
                  const color = colorByNode.get(node.id) ?? "#71717a";
                  const isSelected = node.id === selectedSeries?.nodeId;
                  return (
                    <StatRow
                      key={node.id}
                      label={node.label}
                      color={color}
                      tracked={tracked}
                      selected={tracked && isSelected}
                      stats={stats}
                      hasData={!!result}
                      onToggleTracked={() => onToggleTracked(node.id)}
                      onSelect={() => tracked && setSelectedNodeId(node.id)}
                    />
                  );
                })
              : series.map((s) => {
                  const stats = seriesStats(s.values);
                  const isSelected = s.nodeId === selectedSeries?.nodeId;
                  return (
                    <StatRow
                      key={s.nodeId}
                      label={s.label}
                      color={s.color}
                      tracked
                      selected={isSelected}
                      stats={stats}
                      hasData
                      onSelect={() => setSelectedNodeId(s.nodeId)}
                    />
                  );
                })}
          </div>

          {/* value-at-step readout */}
          {selectedSeries && (
            <div className="shrink-0 border-t border-zinc-800 p-3">
              <div className="mb-1.5 text-[11px] text-zinc-500">
                Value at Step{" "}
                <span className="font-mono font-semibold text-zinc-300">
                  {live ? Math.min(currentStep, totalSteps) : domainSteps}
                </span>{" "}
                · {selectedSeries.label}
              </div>
              <div className="flex items-center gap-3">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md"
                  style={{ backgroundColor: selectedSeries.color }}
                >
                  <span className="text-[10px] font-bold text-black/70">
                    {fmt(selectedValue)}
                  </span>
                </div>
                <span className="font-mono text-2xl font-semibold tabular-nums text-white">
                  {fmt(selectedValue)}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatRow({
  label,
  color,
  tracked,
  selected,
  stats,
  hasData,
  onToggleTracked,
  onSelect,
}: {
  label: string;
  color: string;
  tracked: boolean;
  selected: boolean;
  stats: { mean: number; median: number; min: number; max: number };
  hasData: boolean;
  onToggleTracked?: () => void;
  onSelect?: () => void;
}) {
  return (
    <div
      className={`grid grid-cols-[1fr_repeat(4,minmax(0,2.6rem))] items-center gap-1 px-3 py-1.5 ${
        selected ? "bg-zinc-800/60" : "hover:bg-zinc-900"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        {onToggleTracked && (
          <button
            onClick={onToggleTracked}
            title={tracked ? "Stop tracking" : "Track this node"}
            className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border"
            style={{
              borderColor: tracked ? color : "#3f3f46",
              backgroundColor: tracked ? color : "transparent",
            }}
          />
        )}
        {!onToggleTracked && (
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: color }}
          />
        )}
        <button
          onClick={onSelect}
          className={`min-w-0 truncate text-left text-xs ${
            tracked ? "text-zinc-200" : "text-zinc-500"
          }`}
          title={label}
        >
          {label}
        </button>
      </div>
      {hasData ? (
        <>
          <span className="text-right font-mono text-[11px] tabular-nums text-zinc-400">
            {fmt(stats.mean)}
          </span>
          <span className="text-right font-mono text-[11px] tabular-nums text-zinc-400">
            {fmt(stats.median)}
          </span>
          <span className="text-right font-mono text-[11px] tabular-nums text-zinc-400">
            {fmt(stats.min)}
          </span>
          <span className="text-right font-mono text-[11px] tabular-nums text-zinc-400">
            {fmt(stats.max)}
          </span>
        </>
      ) : (
        <span className="col-span-4 text-right text-[11px] text-zinc-600">—</span>
      )}
    </div>
  );
}
