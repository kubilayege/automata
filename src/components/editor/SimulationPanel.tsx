"use client";

import type { SimulationResult } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Play, Pause, RotateCcw, StepForward } from "lucide-react";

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
}: SimulationPanelProps) {
  const currentValues = result?.steps[currentStep - 1]?.poolValues;

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-zinc-800">
        <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">
          Simulation
        </h3>

        <div className="flex items-center gap-2 mb-3">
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
          <span className="ml-auto font-mono text-sm text-zinc-400">
            {currentStep} / {totalSteps}
          </span>
        </div>

        <div>
          <Label>Total Steps</Label>
          <Input
            type="number"
            min={1}
            max={1000}
            value={totalSteps}
            onChange={(e) => onSetTotalSteps(parseInt(e.target.value) || 100)}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">
          Pool Values
        </h4>
        {currentValues && Object.keys(currentValues).length > 0 ? (
          <div className="space-y-2">
            {Object.entries(currentValues).map(([id, value]) => (
              <div
                key={id}
                className="flex items-center justify-between rounded-lg bg-zinc-900 px-3 py-2"
              >
                <span className="text-sm text-zinc-300">
                  {poolLabels[id] ?? id}
                </span>
                <span className="font-mono text-sm text-white tabular-nums">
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
            <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">
              Recent Events
            </h4>
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {result.steps[currentStep - 1]?.events
                .slice(-8)
                .reverse()
                .map((event, i) => (
                  <div
                    key={i}
                    className="text-[11px] text-zinc-500 font-mono truncate"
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
