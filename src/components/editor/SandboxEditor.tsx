"use client";

import { useEffect, useRef, useState } from "react";
import { DiagramEditor } from "./DiagramEditor";
import { createDefaultDiagram } from "@/lib/simulation/engine";
import { decodeDiagram, encodeDiagram } from "@/lib/share";
import { useLocalSimulationRuns } from "@/lib/simulation-runs";
import type { Diagram } from "@/lib/types";

const CACHE_KEY = "automata-sandbox";

function readHashDiagram(): Diagram | null {
  if (typeof window === "undefined") return null;
  const hash = window.location.hash.replace(/^#/, "");
  if (!hash) return null;
  const match = hash.match(/(?:^|[?&])d=([^&]+)/);
  const code = match ? match[1] : hash;
  return decodeDiagram(code);
}

function readCacheDiagram(): Diagram | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Diagram;
  } catch {
    return null;
  }
}

/**
 * The tool. No account, no project list — the diagram lives in the URL hash
 * and the browser cache. Opening a share link restores it exactly; otherwise
 * we restore the last thing you were working on.
 */
export function SandboxEditor() {
  const [initial, setInitial] = useState<Diagram | null>(null);

  useEffect(() => {
    // Browser-only read on mount: the diagram lives in the URL hash and
    // localStorage, neither of which exists during server rendering.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setInitial(readHashDiagram() ?? readCacheDiagram() ?? createDefaultDiagram());
  }, []);

  if (!initial) {
    return (
      <div className="flex h-screen items-center justify-center bg-zinc-950">
        <div className="text-sm text-zinc-500">Loading…</div>
      </div>
    );
  }

  return <SandboxEditorInner initial={initial} />;
}

function SandboxEditorInner({ initial }: { initial: Diagram }) {
  const lastCode = useRef<string>("");
  const { runs, saveRun, deleteRun } = useLocalSimulationRuns("sandbox");

  const handleSave = async (d: Diagram) => {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(d));
    } catch {
      // Cache is best-effort; ignore quota errors.
    }
    // Keep the URL in sync so the page is always shareable and refresh-safe,
    // without polluting browser history.
    const code = encodeDiagram(d);
    if (code !== lastCode.current) {
      lastCode.current = code;
      window.history.replaceState(null, "", `#d=${code}`);
    }
  };

  return (
    <DiagramEditor
      projectId="sandbox"
      projectName="Untitled diagram"
      initialDiagram={initial}
      onSave={handleSave}
      backHref="/"
      savedRuns={runs}
      onSaveRun={saveRun}
      onDeleteRun={deleteRun}
    />
  );
}
