"use client";

import type { SimulationResult } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Play, Pause, RotateCcw, StepForward, LineChart } from "lucide-react";
import { ValueChart } from "./ValueChart";

type SimulationPanelProps = {
  isRunning: boolean;
  currentStep: number;
  totalSteps: number;
  result: SimulationResult | null;
  onPlay: () => void;
  onPause: () => void;
  onReset: () => void;
  onStep: () => void;
  onSetTotalSteps: (steps: number) => void;
  poolLabels: Record<string, string>;
  chartsOpen: boolean;
  onToggleCharts: () => void;
  trackedCount: number;
};

export function SimulationPanel({
  isRunning,
  currentStep,
  totalSteps,
  result,
  onPlay,
  onPause,
  onReset,
  onStep,
  onSetTotalSteps,
  poolLabels,
  chartsOpen,
  onToggleCharts,
  trackedCount,
}: SimulationPanelProps) {
  const currentValues = result?.steps[currentStep - 1]?.poolValues;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b border-zinc-800 p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Simulation
        </h3>

        <div className="mb-3 flex items-center gap-2">
          <Button
            variant={isRunning ? "secondary" : "success"}
            size="icon"
            onClick={isRunning ? onPause : onPlay}
          >
            {isRunning ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4" />
            )}
          </Button>
          <Button variant="secondary" size="icon" onClick={onStep}>
            <StepForward className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={onReset}>
            <RotateCcw className="h-4 w-4" />
          </Button>
          <Button
            variant={chartsOpen ? "default" : "secondary"}
            size="icon"
            onClick={onToggleCharts}
            title="Toggle simulation charts"
          >
            <LineChart className="h-4 w-4" />
          </Button>
          <span className="ml-auto font-mono text-sm text-zinc-400 tabular-nums">
            {currentStep} / {totalSteps}
          </span>
        </div>

        <div className="mb-3 flex items-center justify-between text-xs">
          <button
            onClick={onToggleCharts}
            className="text-zinc-400 transition-colors hover:text-white"
          >
            {chartsOpen ? "Hide charts" : "Show charts"}
          </button>
          <span className="text-zinc-500">
            {trackedCount} tracked node{trackedCount === 1 ? "" : "s"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Label className="mb-0 shrink-0">Total Steps</Label>
          <Input
            type="number"
            min={1}
            max={1000}
            value={totalSteps}
            onChange={(e) => onSetTotalSteps(parseInt(e.target.value) || 100)}
            className="h-8 w-24"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Values over time
        </h4>
        <ValueChart
          result={result}
          currentStep={currentStep}
          poolLabels={poolLabels}
        />

        <h4 className="mb-3 mt-6 text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Pool Values
        </h4>
        {currentValues && Object.keys(currentValues).length > 0 ? (
          <div className="space-y-2">
            {Object.entries(currentValues).map(([id, value]) => (
              <div
                key={id}
                className="flex items-center justify-between rounded-lg bg-zinc-900 px-3 py-2"
              >
                <span className="truncate text-sm text-zinc-300">
                  {poolLabels[id] ?? id}
                </span>
                <span className="ml-2 shrink-0 font-mono text-sm tabular-nums text-white">
                  {value.toFixed(1)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-zinc-600">Run simulation to see values</p>
        )}

        {result && currentStep > 0 && (
          <div className="mt-6">
            <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Recent Events
            </h4>
            <div className="space-y-1">
              {result.steps[currentStep - 1]?.events
                .slice(-8)
                .reverse()
                .map((event, i) => (
                  <div
                    key={i}
                    className="truncate font-mono text-[11px] text-zinc-500"
                  >
                    <span className="text-zinc-400">{event.type}</span>{" "}
                    {event.amount.toFixed(1)} {event.resourceType}
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
