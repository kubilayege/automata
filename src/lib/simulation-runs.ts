"use client";

import { useCallback, useEffect, useState } from "react";
import type { SimulationRun, SimulationRunInput } from "./types";

const KEY_PREFIX = "automata-runs:";

function storageKey(projectId: string): string {
  return `${KEY_PREFIX}${projectId}`;
}

function readRuns(projectId: string): SimulationRun[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(storageKey(projectId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SimulationRun[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRuns(projectId: string, runs: SimulationRun[]) {
  try {
    localStorage.setItem(storageKey(projectId), JSON.stringify(runs));
  } catch {
    // Best-effort: ignore quota errors.
  }
}

/**
 * localStorage-backed simulation-run history, used for local-only and sandbox
 * projects that have no Convex deployment behind them. Mirrors the shape the
 * Convex-backed editor exposes so the chart panel is backend-agnostic.
 */
export function useLocalSimulationRuns(projectId: string) {
  const [runs, setRuns] = useState<SimulationRun[]>([]);

  useEffect(() => {
    // Hydrate from localStorage on mount / when the project changes. This is a
    // browser-only external store, so the read must live in an effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRuns(readRuns(projectId));
  }, [projectId]);

  const saveRun = useCallback(
    async (input: SimulationRunInput) => {
      const run: SimulationRun = {
        ...input,
        id: `run-${Date.now()}`,
        createdAt: Date.now(),
      };
      setRuns((prev) => {
        // Newest first, capped to match the cloud query's bound.
        const next = [run, ...prev].slice(0, 50);
        writeRuns(projectId, next);
        return next;
      });
    },
    [projectId],
  );

  const deleteRun = useCallback(
    async (id: string) => {
      setRuns((prev) => {
        const next = prev.filter((r) => r.id !== id);
        writeRuns(projectId, next);
        return next;
      });
    },
    [projectId],
  );

  return { runs, saveRun, deleteRun };
}
